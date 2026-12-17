package com.streamvault.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.VideoLibrary
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.adaptive.navigationsuite.NavigationSuiteScaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import com.streamvault.app.domain.model.VaultVideo
import com.streamvault.app.ui.components.AccessShareSheet
import com.streamvault.app.ui.screens.AccountSecurityScreen
import com.streamvault.app.ui.screens.AuthScreen
import com.streamvault.app.ui.screens.CinemaPlayerScreen
import com.streamvault.app.ui.screens.ExploreSharedScreen
import com.streamvault.app.ui.screens.MyVaultScreen
import com.streamvault.app.ui.theme.CinemaColors
import com.streamvault.app.ui.theme.StreamVaultTheme
import com.streamvault.app.ui.viewmodel.VaultViewModel

class MainActivity : ComponentActivity() {

    private var pendingDeepLink by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        pendingDeepLink = intent?.dataString

        setContent {
            StreamVaultTheme {
                StreamVaultRoot(
                    deepLinkUri = pendingDeepLink,
                    onConsumeDeepLink = { pendingDeepLink = null }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        pendingDeepLink = intent.dataString
    }
}

@Composable
private fun StreamVaultRoot(
    deepLinkUri: String?,
    onConsumeDeepLink: () -> Unit,
    vm: VaultViewModel = viewModel()
) {
    val state by vm.uiState.collectAsState()
    var activeTab by remember { mutableIntStateOf(0) }
    var shareSheetTarget by remember { mutableStateOf<VaultVideo?>(null) }
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.statusMessage) {
        state.statusMessage?.let { msg ->
            snackbarHostState.showSnackbar(msg)
            vm.clearStatusMessage()
        }
    }

    LaunchedEffect(deepLinkUri, state.currentUser) {
        if (deepLinkUri != null && state.currentUser != null) {
            vm.openByShareInput(deepLinkUri)
            onConsumeDeepLink()
        }
    }

    if (state.currentUser == null) {
        AuthScreen(
            isBusy = state.isBusy,
            errorMessage = state.statusMessage,
            onSignInClick = { ctx -> vm.signInWithGoogle(ctx) }
        )
        return
    }

    val playerVideo = state.selectedPlayerVideo
    if (playerVideo != null) {
        CinemaPlayerScreen(
            video = playerVideo,
            isOwner = playerVideo.ownerId == state.currentUser?.uid,
            onClose = { vm.closePlayer() },
            onOpenShareSheet = { shareSheetTarget = playerVideo }
        )
    } else {
        NavigationSuiteScaffold(
            navigationSuiteItems = {
                item(
                    selected = activeTab == 0,
                    onClick = { activeTab = 0 },
                    icon = { Icon(Icons.Default.VideoLibrary, contentDescription = null) },
                    label = { Text("คลังของฉัน") }
                )
                item(
                    selected = activeTab == 1,
                    onClick = { activeTab = 1 },
                    icon = { Icon(Icons.Default.Explore, contentDescription = null) },
                    label = { Text("สำรวจและแชร์") }
                )
                item(
                    selected = activeTab == 2,
                    onClick = { activeTab = 2 },
                    icon = { Icon(Icons.Default.AccountCircle, contentDescription = null) },
                    label = { Text("บัญชี") }
                )
            }
        ) {
            Scaffold(
                containerColor = CinemaColors.ObsidianBlack,
                snackbarHost = { SnackbarHost(snackbarHostState) }
            ) { innerPadding ->
                androidx.compose.foundation.layout.Box(modifier = Modifier.padding(innerPadding)) {
                    when (activeTab) {
                        0 -> MyVaultScreen(
                            videos = state.myVideos,
                            activeTranscodes = state.activeTranscodes,
                            storageUsedBytes = state.storageUsedBytes,
                            onUploadVideo = vm::uploadAndTranscodeVideo,
                            onCancelTranscode = vm::cancelTranscode,
                            onPlayVideo = vm::requestPlayVideo,
                            onManageShare = { shareSheetTarget = it }
                        )
                        1 -> ExploreSharedScreen(
                            publicVideos = state.publicVideos,
                            sharedWithMe = state.sharedWithMe,
                            onOpenShareInput = vm::openByShareInput,
                            onPlayVideo = vm::requestPlayVideo
                        )
                        2 -> AccountSecurityScreen(
                            user = state.currentUser,
                            myVideos = state.myVideos,
                            onSignOut = vm::signOut
                        )
                    }
                }
            }
        }
    }

    state.passwordPromptVideo?.let { target ->
        var pwd by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = vm::dismissPasswordPrompt,
            containerColor = CinemaColors.DeepSlate,
            title = { Text("กรอกรหัสผ่านเพื่อรับชม", color = CinemaColors.TextPrimary) },
            text = {
                androidx.compose.foundation.layout.Column {
                    Text(target.title, color = CinemaColors.TextSecondary)
                    OutlinedTextField(
                        value = pwd,
                        onValueChange = { pwd = it },
                        label = { Text("รหัสผ่าน") },
                        singleLine = true
                    )
                    state.passwordError?.let {
                        Text(it, color = CinemaColors.CrimsonAlert)
                    }
                }
            },
            confirmButton = {
                Button(onClick = { vm.submitVideoPassword(pwd) }) { Text("ปลดล็อก") }
            },
            dismissButton = {
                TextButton(onClick = vm::dismissPasswordPrompt) { Text("ยกเลิก") }
            }
        )
    }

    shareSheetTarget?.let { target ->
        AccessShareSheet(
            video = target,
            accessLogs = state.accessLogs,
            onLoadLogs = { vm.loadAccessLogs(target.id) },
            onSaveSettings = { mode, emails, pwdOn, pwd, exp ->
                vm.saveAccessSettings(target, mode, emails, pwdOn, pwd, exp)
                shareSheetTarget = null
            },
            onRevokeLink = {
                vm.revokeShareLink(target)
                shareSheetTarget = null
            },
            onDismiss = { shareSheetTarget = null }
        )
    }
}
