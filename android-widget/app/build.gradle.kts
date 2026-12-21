plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Release builds pass -PrestokVersion=1.2.3 (from the git tag).
val restokVersion = (findProperty("restokVersion") as String?) ?: "1.0.0"
val (major, minor, patch) = restokVersion.split(".").map { it.toInt() }

android {
    namespace = "app.restok.widget"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.restok.widget"
        minSdk = 26
        targetSdk = 34
        versionCode = major * 10000 + minor * 100 + patch
        versionName = restokVersion
    }

    // Signing comes from the environment; the keystore is never in the repo.
    val keystore = System.getenv("RESTOK_KEYSTORE")
    signingConfigs {
        if (keystore != null) create("release") {
            storeFile = file(keystore)
            storePassword = System.getenv("RESTOK_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("RESTOK_KEY_ALIAS")
            keyPassword = System.getenv("RESTOK_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303") // Android's org.json is a stub in unit tests
}
