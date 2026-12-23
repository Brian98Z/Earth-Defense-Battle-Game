#!/usr/bin/env bash
# Rebuild the portrait WebView APK using only the Android SDK build tools.
# Requires JAVA_HOME pointing at a JDK 8+ and ANDROID_LOCAL_SDK or ANDROID_HOME.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_LOCAL_SDK:-${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}}"
BT="$SDK/build-tools/36.0.0"
JAR="$SDK/platforms/android-37.0/android.jar"
JAVA_HOME="${JAVA_HOME:-/c/Program Files/Microsoft/jdk-21.0.13.103-hotspot}"
JAVAC="$JAVA_HOME/bin/javac.exe"
KEYTOOL="$JAVA_HOME/bin/keytool.exe"

cd "$ROOT"
# Package the latest web build from ../www before every build.
if [ -d "$ROOT/../www" ]; then WEB_ROOT="$ROOT/../www"; else WEB_ROOT="$ROOT/.."; fi
rm -rf assets && mkdir -p assets
cp -r "$WEB_ROOT"/. assets/

rm -rf build/classes build/compiled.flata build/base.apk build/unsigned.apk build/aligned.apk build/*.dex
mkdir -p build/classes gen

"$BT/aapt2.exe" compile --dir res -o build/compiled.flata
"$BT/aapt2.exe" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml \
  --java gen --min-sdk-version 21 --target-sdk-version 31 \
  --version-code 1 --version-name 1.0 -A assets build/compiled.flata

find build/classes -name '*.class' -delete
"$JAVAC" -source 8 -target 8 -bootclasspath "$JAR" \
  -d build/classes gen/com/omp/earthguard/R.java src/com/omp/earthguard/MainActivity.java
find build/classes -name '*.class' > build/classes.txt
"$BT/d8.bat" --lib "$JAR" --min-api 21 --output build/ @build/classes.txt

cp build/base.apk build/unsigned.apk
python - <<'PY'
import zipfile
with zipfile.ZipFile('build/unsigned.apk', 'a') as apk:
    apk.write('build/classes.dex', 'classes.dex')
PY

"$BT/zipalign.exe" -f -p 4 build/unsigned.apk build/aligned.apk
if [ ! -f keystore/debug.jks ]; then
  mkdir -p keystore
  "$KEYTOOL" -genkeypair -v -keystore keystore/debug.jks \
    -storepass android -keypass android -alias androiddebugkey \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US"
fi
"$BT/apksigner.bat" sign --ks keystore/debug.jks \
  --ks-pass pass:android --key-pass pass:android \
  --v1-signing-enabled true --v2-signing-enabled true build/aligned.apk
"$BT/apksigner.bat" verify --verbose build/aligned.apk
cp build/aligned.apk earth-guardian.apk
echo "Built: $ROOT/earth-guardian.apk"
