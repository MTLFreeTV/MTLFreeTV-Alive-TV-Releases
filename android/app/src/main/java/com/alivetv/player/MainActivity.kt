package com.alivetv.player

import android.os.Bundle
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.StarBorder
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import org.videolan.libvlc.util.VLCVideoLayout

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ChartboostVpnAdManager.initialize(this)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = Color(0xFF10B981))) {
                IptvVlcScreen()
            }
        }
    }
}

@Composable
fun IptvVlcScreen(viewModel: IptvViewModel = viewModel()) {
    val context = LocalContext.current
    val channelItems by viewModel.displayChannels.collectAsState()
    val selectedChannel by viewModel.selectedChannel.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val searchQuery by viewModel.searchQuery.collectAsState()
    val categories by viewModel.categories.collectAsState()
    val selectedCategory by viewModel.selectedCategory.collectAsState()
    val selectedCountry by viewModel.selectedCountry.collectAsState()
    val hideOffline by viewModel.hideOffline.collectAsState()
    val validation by viewModel.validationStats.collectAsState()

    var showRevalidateDialog by remember { mutableStateOf(false) }
    var showManualLoginDialog by remember { mutableStateOf(false) }
    var showVpnNoticeDialog by remember { mutableStateOf(false) }
    var adFreeActive by remember { mutableStateOf(ChartboostVpnAdManager.isAdFreeActive()) }

    val playerManager = remember { VlcPlayerManager(context) }
    DisposableEffect(Unit) { onDispose { playerManager.release() } }
    LaunchedEffect(selectedChannel) { selectedChannel?.let { playerManager.play(it.streamUrl) } }

    Column(modifier = Modifier.fillMaxSize().background(Color(0xFF0F0F0F))) {
        Box(modifier = Modifier.fillMaxWidth().weight(0.36f).background(Color.Black), contentAlignment = Alignment.Center) {
            AndroidView(
                factory = { ctx ->
                    VLCVideoLayout(ctx).apply {
                        layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                        playerManager.attachLayout(this)
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
            if (isLoading) CircularProgressIndicator(color = Color.White)
            Row(modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)) {
                IconButton(onClick = {
                    ChartboostVpnAdManager.showHelpUsRewarded { adFreeActive = true }
                }) {
                    Icon(Icons.Default.Favorite, contentDescription = "Help Us (Rewarded Ad)", tint = Color(0xFF10B981))
                }
                IconButton(onClick = {
                    ChartboostVpnAdManager.showBeforeVpn { showVpnNoticeDialog = true }
                }) {
                    Icon(Icons.Default.Security, contentDescription = "VPN", tint = Color.White)
                }
                IconButton(onClick = { showManualLoginDialog = true }) {
                    Icon(Icons.Default.Key, contentDescription = "Manual Server Login", tint = Color.White)
                }
                IconButton(onClick = { showRevalidateDialog = true }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Revalidate Source", tint = Color(0xFF10B981))
                }
            }
        }

        if (!adFreeActive && BuildConfig.CHARTBOOST_APP_ID.isNotBlank()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
                    .background(Color(0xFF141416)),
                contentAlignment = Alignment.Center
            ) {
                AndroidView(
                    factory = { ctx -> ChartboostVpnAdManager.createPlayerBanner(ctx) },
                    modifier = Modifier.wrapContentSize()
                )
            }
        }

        ChannelFilterBar(
            searchQuery = searchQuery,
            onQueryChange = viewModel::onSearchQueryChanged,
            categories = categories,
            selectedCategory = selectedCategory,
            onCategoryChange = viewModel::onCategorySelected,
            countries = viewModel.availableCountries,
            selectedCountry = selectedCountry,
            onCountrySelected = viewModel::selectCountry
        )

        Box(modifier = Modifier.fillMaxWidth().weight(0.64f)) {
            if (channelItems.isEmpty() && !isLoading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No channels match your criteria", color = Color.Gray)
                }
            } else {
                LazyColumn(modifier = Modifier.fillMaxSize()) {
                    items(items = channelItems, key = { it.channel.streamUrl }) { item ->
                        val channel = item.channel
                        val isCurrent = channel.streamUrl == selectedChannel?.streamUrl
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(if (isCurrent) Color(0xFF262626) else Color.Transparent)
                                .clickable { viewModel.selectChannel(channel) }
                                .padding(horizontal = 14.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            AsyncImage(model = channel.logoUrl, contentDescription = channel.name, modifier = Modifier.size(34.dp))
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(channel.name, color = if (isCurrent) Color(0xFF4CAF50) else Color.White, maxLines = 1)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    channel.group?.let { Text(it, color = Color.Gray, style = MaterialTheme.typography.bodySmall) }
                                    when (channel.healthStatus) {
                                        StreamHealthStatus.ONLINE -> Text("● ${channel.latencyMs ?: 0}ms", color = Color(0xFF10B981), style = MaterialTheme.typography.bodySmall)
                                        StreamHealthStatus.SLOW -> Text("● Slow", color = Color(0xFFF59E0B), style = MaterialTheme.typography.bodySmall)
                                        StreamHealthStatus.OFFLINE -> Text("● Offline", color = Color(0xFFF43F5E), style = MaterialTheme.typography.bodySmall)
                                        else -> {}
                                    }
                                }
                            }
                            IconButton(onClick = { viewModel.toggleFavorite(channel, item.isFavorite) }) {
                                Icon(
                                    imageVector = if (item.isFavorite) Icons.Filled.Star else Icons.Outlined.StarBorder,
                                    contentDescription = "Favorite",
                                    tint = if (item.isFavorite) Color(0xFFFFD700) else Color.Gray
                                )
                            }
                        }
                        HorizontalDivider(color = Color(0xFF1E1E1E), thickness = 0.5.dp)
                    }
                }
            }
        }
    }

    if (showManualLoginDialog) {
        var name by remember { mutableStateOf("") }
        var url by remember { mutableStateOf("") }
        var user by remember { mutableStateOf("") }
        var pass by remember { mutableStateOf("") }
        var useXtream by remember { mutableStateOf(true) }
        AlertDialog(
            onDismissRequest = { showManualLoginDialog = false },
            containerColor = Color(0xFF1C1C1F),
            title = { Text("Manual Server / Credentials", color = Color.White) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = useXtream, onClick = { useXtream = true }, label = { Text("Xtream Login") })
                        FilterChip(selected = !useXtream, onClick = { useXtream = false }, label = { Text("Direct M3U") })
                    }
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Profile Name") }, singleLine = true)
                    OutlinedTextField(value = url, onValueChange = { url = it }, label = { Text(if (useXtream) "Server / Portal URL" else "M3U URL") }, singleLine = true)
                    OutlinedTextField(value = user, onValueChange = { user = it }, label = { Text("Username") }, singleLine = true)
                    OutlinedTextField(value = pass, onValueChange = { pass = it }, label = { Text("Password") }, visualTransformation = PasswordVisualTransformation(), singleLine = true)
                }
            },
            confirmButton = {
                Button(onClick = {
                    if (url.isNotBlank()) {
                        viewModel.connectManualSource(name, url, user, pass, if (useXtream) PlaylistAuthMode.XTREAM_M3U8 else PlaylistAuthMode.DIRECT_M3U)
                    }
                    showManualLoginDialog = false
                }) { Text("Connect") }
            },
            dismissButton = { TextButton(onClick = { showManualLoginDialog = false }) { Text("Cancel") } }
        )
    }

    if (showRevalidateDialog) {
        AlertDialog(
            onDismissRequest = { showRevalidateDialog = false },
            containerColor = Color(0xFF1C1C1F),
            title = { Text("Source Revalidation & Health", color = Color.White) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Active Feed: ${selectedCountry.flag} ${selectedCountry.name}", color = Color(0xFF10B981))
                    Button(onClick = { viewModel.revalidateSource() }, modifier = Modifier.fillMaxWidth()) {
                        Text("Re-fetch Source")
                    }
                    OutlinedButton(onClick = { viewModel.runHealthProbe() }, enabled = !validation.isValidating, modifier = Modifier.fillMaxWidth()) {
                        Text(if (validation.isValidating) "Probing (${validation.progressPercent}%)..." else "Probe Stream Health")
                    }
                    if (validation.totalChecked > 0) {
                        Text("Online: ${validation.onlineCount} • Slow: ${validation.slowCount} • Offline: ${validation.offlineCount}", color = Color.White)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = hideOffline, onCheckedChange = { viewModel.toggleHideOffline() })
                        Text("Hide Offline Channels", color = Color.White)
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showRevalidateDialog = false }) { Text("Done") } }
        )
    }

    if (showVpnNoticeDialog) {
        AlertDialog(
            onDismissRequest = { showVpnNoticeDialog = false },
            containerColor = Color(0xFF1C1C1F),
            title = { Text("Alive TV VPN", color = Color.White) },
            text = {
                Text(
                    "VPN gate completed (Chartboost VPN_Gate). Connect your preferred VpnHood (vh://), WireGuard, or OpenVPN tunnel for private streaming.",
                    color = Color.LightGray
                )
            },
            confirmButton = { TextButton(onClick = { showVpnNoticeDialog = false }) { Text("OK") } }
        )
    }
}
