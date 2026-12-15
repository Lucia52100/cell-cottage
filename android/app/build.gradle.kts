import java.util.Properties
import org.gradle.api.tasks.Sync

plugins {
    id("com.android.application")
}

val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) {
        keystorePropsFile.inputStream().use { load(it) }
    }
}

android {
    namespace = "com.cellcottage.notebook"
    compileSdk = 35
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "com.cellcottage.notebook"
        minSdk = 26
        targetSdk = 35
        versionCode = 4
        versionName = "4.2.0"
    }

    signingConfigs {
        create("release") {
            if (keystorePropsFile.exists()) {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (keystorePropsFile.exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // 官方推荐的本地 Web 内容加载器，避免 file:// 在 targetSdk 30+ 的同源限制。
    implementation("androidx.webkit:webkit:1.12.1")
}

/**
 * 把仓库根目录的 Web 应用同步进 Android assets。
 * 这样 Android Studio / Gradle 构建时不需要手动复制，也不会用到旧页面。
 */
val syncWebAssets = tasks.register<Sync>("syncWebAssets") {
    from(rootProject.projectDir.parentFile) {
        include("index.html")
        include("manifest.webmanifest")
        include("css/**")
        include("js/**")
        include("assets/**")
    }
    into(layout.projectDirectory.dir("src/main/assets/web"))
}

tasks.named("preBuild") {
    dependsOn(syncWebAssets)
}

tasks.matching { it.name.startsWith("merge") && it.name.endsWith("Assets") }.configureEach {
    dependsOn(syncWebAssets)
}
