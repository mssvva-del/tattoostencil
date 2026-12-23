#!/bin/bash
# run.sh android|ios <flows...>: every flow runs even if an earlier one failed. Results in qa/out.
cd "$(dirname "$0")"; P=$1; shift; mkdir -p out; export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=180000
node mock.mjs > out/server.log 2>&1 & MOCK=$!
APP=com.prisra.tattoostencil; BAD=0
if [ $P = android ]; then
  adb root; sleep 3; adb wait-for-device; adb reverse tcp:8787 tcp:8787; adb install -r app.apk
  maestro test 00-media.yaml > out/media.txt 2>&1
  adb push ../assets/hero_before.jpg /sdcard/Download/photo.jpg; adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/photo.jpg
  adb shell settings put global window_animation_scale 0; adb shell settings put global hide_error_dialogs 1 # the emulator's own launcher hangs
  adb shell 'input keyevent 4'; sleep 15; adb logcat -c
else
  xcrun simctl addmedia "$UDID" ../assets/hero_before.jpg; D="--udid $UDID"
fi
for f in "$@"; do
  n=${f%.yaml}; mkdir -p out/$n
  t() { timeout 1800 maestro $D test $f --test-output-dir out/$n/t --debug-output out/$n/d > out/$n/log.txt 2>&1; }
  # retry only when the test driver itself died: a real failure always leaves a FAILED step in the log
  if t || { ! grep -q FAILED out/$n/log.txt && cp out/$n/log.txt out/$n/log1.txt && t; }; then echo "PASS $n"; else echo "FAIL $n"; BAD=1; fi | tee -a out/result.txt
  grep -E "FAILED|Assertion|rror" out/$n/log.txt | head -5
  if [ $P = android ]; then adb exec-out screencap -p > out/$n/last.png; else xcrun simctl io "$UDID" screenshot out/$n/last.png; fi 2>/dev/null
done
if [ $P = android ]; then
  adb logcat -d -b crash > out/crash.txt; adb logcat -d | grep -E "ReactNativeJS|FATAL|ANR in" > out/js.txt
  python3 extra_android.py > out/extra.txt 2>&1; cat out/extra.txt
else
  cp ~/Library/Logs/DiagnosticReports/*Tattoo* out/ 2>/dev/null
fi
pip3 install -q --break-system-packages pillow >/dev/null 2>&1; python3 - <<'P'
import glob, os
from PIL import Image
for f in glob.glob('out/**/*.png', recursive=True):
    if 'files/' in f: continue
    i = Image.open(f).convert('RGB'); i.thumbnail((1000, 1000)); i.save(f[:-3] + 'jpg', quality=80); os.remove(f)
P
find out -name '*.json' -delete; find out -name maestro.log -delete
kill $MOCK; echo; cat out/result.txt; ! grep -q FAIL out/result.txt
