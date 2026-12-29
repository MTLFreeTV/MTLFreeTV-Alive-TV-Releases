package com.alivetv.player

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

data class ValidationStats(
    val isValidating: Boolean = false,
    val progressPercent: Int = 0,
    val onlineCount: Int = 0,
    val slowCount: Int = 0,
    val offlineCount: Int = 0,
    val totalChecked: Int = 0
)

class IptvViewModel(application: Application) : AndroidViewModel(application) {
    private val favoriteDao = AppDatabase.getDatabase(application).favoriteDao()

    val availableCountries = listOf(
        Country("ca", "Canada", "🇨🇦"),
        Country("us", "United States", "🇺🇸"),
        Country("uk", "United Kingdom", "🇬🇧"),
        Country("fr", "France", "🇫🇷"),
        Country("de", "Germany", "🇩🇪"),
        Country("it", "Italy", "🇮🇹"),
        Country("es", "Spain", "🇪🇸"),
        Country("mx", "Mexico", "🇲🇽"),
        Country("jp", "Japan", "🇯🇵"),
        Country("au", "Australia", "🇦🇺")
    )

    private val _selectedCountry = MutableStateFlow(availableCountries[0])
    val selectedCountry = _selectedCountry.asStateFlow()

    private var customServerUrl: String? = null
    private var customUsername: String? = null
    private var customPassword: String? = null
    private var customAuthMode: PlaylistAuthMode = PlaylistAuthMode.DIRECT_M3U

    private val _rawChannels = MutableStateFlow<List<Channel>>(emptyList())
    val searchQuery = MutableStateFlow("")
    val selectedCategory = MutableStateFlow("All")
    val hideOffline = MutableStateFlow(false)

    private val _validationStats = MutableStateFlow(ValidationStats())
    val validationStats = _validationStats.asStateFlow()

    val favoriteUrls: StateFlow<Set<String>> = favoriteDao.getAllFavoriteUrls()
        .map { it.toSet() }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptySet())

    val categories: StateFlow<List<String>> = _rawChannels
        .map { list ->
            val set = sortedSetOf<String>()
            list.forEach { ch -> ch.group?.trim()?.takeIf { it.isNotBlank() }?.let { set.add(it) } }
            listOf("All") + set.toList()
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), listOf("All"))

    val displayChannels: StateFlow<List<ChannelUiModel>> = combine(
        _rawChannels, searchQuery, selectedCategory, favoriteUrls, hideOffline
    ) { channels, query, category, favorites, filterOffline ->
        channels
            .filter { ch ->
                val matchesHealth = !filterOffline || ch.healthStatus != StreamHealthStatus.OFFLINE
                val matchesCat = (category == "All") || (ch.group.equals(category, ignoreCase = true))
                val matchesQuery = query.isBlank() || ch.name.contains(query, ignoreCase = true)
                matchesHealth && matchesCat && matchesQuery
            }
            .map { ch -> ChannelUiModel(channel = ch, isFavorite = favorites.contains(ch.streamUrl)) }
            .sortedWith(compareByDescending<ChannelUiModel> { it.isFavorite }.thenBy { it.channel.name.lowercase() })
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _selectedChannel = MutableStateFlow<Channel?>(null)
    val selectedChannel = _selectedChannel.asStateFlow()

    private val _isLoading = MutableStateFlow(true)
    val isLoading = _isLoading.asStateFlow()

    init {
        loadCountryPlaylist(_selectedCountry.value)
    }

    fun selectCountry(country: Country) {
        customServerUrl = null
        customUsername = null
        customPassword = null
        _selectedCountry.value = country
        selectedCategory.value = "All"
        searchQuery.value = ""
        loadCountryPlaylist(country)
    }

    fun connectManualSource(
        name: String,
        serverUrl: String,
        username: String?,
        password: String?,
        mode: PlaylistAuthMode
    ) {
        customServerUrl = serverUrl.trim()
        customUsername = username?.trim()
        customPassword = password
        customAuthMode = mode
        _selectedCountry.value = Country("custom", name.ifBlank { "Manual Server" }, "🔑")
        selectedCategory.value = "All"
        searchQuery.value = ""
        fetchCurrent(forceNetwork = true)
    }

    fun revalidateSource() {
        fetchCurrent(forceNetwork = true)
    }

    private fun loadCountryPlaylist(country: Country, forceNetwork: Boolean = false) {
        val url = "https://iptv-org.github.io/iptv/countries/${country.code}.m3u"
        viewModelScope.launch {
            _isLoading.value = true
            _validationStats.value = ValidationStats()
            val body = PlaylistFetcher.fetchM3u(url, forceNetwork = forceNetwork)
            val parsed = M3uParser.parse(body.orEmpty())
            _rawChannels.value = parsed
            _selectedChannel.value = parsed.firstOrNull()
            _isLoading.value = false
        }
    }

    private fun fetchCurrent(forceNetwork: Boolean) {
        val url = customServerUrl
        if (url != null) {
            viewModelScope.launch {
                _isLoading.value = true
                _validationStats.value = ValidationStats()
                val body = PlaylistFetcher.fetchM3u(url, customUsername, customPassword, customAuthMode, forceNetwork)
                val parsed = M3uParser.parse(body.orEmpty())
                _rawChannels.value = parsed
                _selectedChannel.value = parsed.firstOrNull()
                _isLoading.value = false
            }
        } else {
            loadCountryPlaylist(_selectedCountry.value, forceNetwork)
        }
    }

    fun runHealthProbe() {
        val channels = _rawChannels.value
        if (channels.isEmpty() || _validationStats.value.isValidating) return
        viewModelScope.launch {
            _validationStats.value = ValidationStats(isValidating = true)
            _rawChannels.value = channels.map { it.copy(healthStatus = StreamHealthStatus.CHECKING) }
            val target = channels.take(80)
            val batchSize = 15
            var online = 0; var slow = 0; var offline = 0; var checked = 0
            for (i in target.indices step batchSize) {
                val slice = target.subList(i, minOf(i + batchSize, target.size))
                val results = StreamHealthProber.probeBatch(slice.map { it.streamUrl })
                _rawChannels.value = _rawChannels.value.map { ch ->
                    results[ch.streamUrl]?.let { ch.copy(healthStatus = it.status, latencyMs = it.latencyMs) } ?: ch
                }
                results.values.forEach {
                    checked++
                    when (it.status) {
                        StreamHealthStatus.ONLINE -> online++
                        StreamHealthStatus.SLOW -> slow++
                        else -> offline++
                    }
                }
                val pct = ((minOf(i + batchSize, target.size).toFloat() / target.size) * 100).toInt()
                _validationStats.value = ValidationStats(true, pct, online, slow, offline, checked)
            }
            _validationStats.value = ValidationStats(false, 100, online, slow, offline, checked)
        }
    }

    fun toggleFavorite(channel: Channel, currentlyFavorite: Boolean) {
        viewModelScope.launch(Dispatchers.IO) {
            if (currentlyFavorite) favoriteDao.removeFavorite(channel.streamUrl)
            else favoriteDao.addFavorite(FavoriteEntity(channel.streamUrl))
        }
    }

    fun onSearchQueryChanged(q: String) { searchQuery.value = q }
    fun onCategorySelected(c: String) { selectedCategory.value = c }
    fun toggleHideOffline() { hideOffline.value = !hideOffline.value }
    fun selectChannel(ch: Channel) { _selectedChannel.value = ch }
}
