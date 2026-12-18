plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.pokebonk.bot"
    compileSdk = 35

    defaultConfig {
        val runNum = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        val buildEpoch = System.currentTimeMillis() / 1000L
        applicationId = "com.pokebonk.bot"
        minSdk = 24
        targetSdk = 35
        versionCode = runNum
        versionName = "1.0.$runNum"
        buildConfigField("long", "APK_BUILD_EPOCH", "${buildEpoch}L")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        val ksFile = rootProject.file("release.keystore")
        val ksPass = System.getenv("ANDROID_KEYSTORE_PASS")?.trim()
        if (ksFile.exists() && !ksPass.isNullOrBlank()) {
            create("persistent") {
                storeFile = ksFile
                storePassword = ksPass
                keyAlias = "pokebonk"
                keyPassword = ksPass
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
            signingConfigs.findByName("persistent")?.let { signingConfig = it }
        }
        release {
            isMinifyEnabled = false
            signingConfigs.findByName("persistent")?.let { signingConfig = it }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
}
