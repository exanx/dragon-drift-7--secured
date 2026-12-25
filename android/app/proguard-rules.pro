# Dragon Drift ProGuard / R8 Rules for Capacitor Release Builds

# Preserve Capacitor plugin annotations and JS bridge interfaces
-keepattributes *Annotation*,Signature,SourceFile,LineNumberTable
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.plugins.** { *; }
-keep class com.dragondrift.game.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
}

# Preserve AdMob Capacitor plugin, Google Mobile Ads, and UMP consent SDKs
-keep class com.getcapacitor.community.admob.** { *; }
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }

# Preserve WebView JavaScript interop
-dontwarn android.webkit.**
-dontwarn com.getcapacitor.**
-dontwarn com.google.android.gms.ads.**
-dontwarn com.google.android.ump.**
