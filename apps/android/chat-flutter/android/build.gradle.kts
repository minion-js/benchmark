// some plugins ask for old versions of these; the app's own versions are used for all
gradle.beforeProject {
    buildscript.configurations.all {
        resolutionStrategy.eachDependency {
            when (requested.module.toString()) {
                "com.android.tools.build:gradle" -> useVersion("9.3.1")
                "org.jetbrains.kotlin:kotlin-gradle-plugin" -> useVersion("2.4.20")
            }
        }
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
// jni asks for platform 35, the app is built with 36
subprojects {
    afterEvaluate {
        extensions.findByType<com.android.build.gradle.BaseExtension>()?.compileSdkVersion(36)
    }
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
