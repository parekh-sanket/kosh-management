#!/bin/bash
# Usage: run.sh <iOS version>. What it found is in $OUT.
mkdir -p $OUT; touch $OUT/marks.txt; exec > >(tee $OUT/log.txt) 2>&1
node iphone/server.mjs & 
xcodebuild -version; RT=$(xcrun simctl list runtimes | grep "iOS $1" | tail -1 | awk '{print $NF}'); echo "runtime $RT"; xcrun simctl list runtimes
ID=$(xcrun simctl create kosh "iPhone 15 Pro" "$RT") || ID=$(xcrun simctl create kosh "iPhone 17 Pro" "$RT"); echo "phone $ID"
xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b | tail -1; xcrun simctl ui $ID appearance dark
(cd iphone && xcodegen generate -q && xcodebuild build-for-testing -project Film.xcodeproj -scheme Film -destination "id=$ID" -derivedDataPath /tmp/dd > $OUT/build.txt 2>&1; tail -3 $OUT/build.txt)
RUN=$(ls /tmp/dd/Build/Products/*.xctestrun); t() { xcodebuild test-without-building -xctestrun "$RUN" -destination "id=$ID" -only-testing:Film/Film/$1 > $OUT/x-$1.txt 2>&1; grep -E "error:|passed|failed" $OUT/x-$1.txt | head -5; }
film() { xcrun simctl io $ID recordVideo --codec h264 --force $OUT/$1.mov 2> $OUT/rec-$1.txt & P=$!; for i in $(seq 40); do grep -q "Recording started" $OUT/rec-$1.txt && break; sleep .25; done; python3 -c 'import time;print(time.time())' > $OUT/$1.start; t $2; kill -INT $P; wait $P; }
ps_web() { ps -axo pid,lstart,command | grep "WebKit.WebContent" | grep -v grep | cut -c1-110; }
t testAdd
film first testFirst
film back testBack
echo "processes"; ps_web
# What an iPhone does to save memory: the page ends while it is away.
xcrun simctl launch $ID com.apple.Preferences > /dev/null; sleep 3; pkill -9 -f WebKit.WebContent; sleep 6; echo "after the end of the page"; ps_web
film killed testKilled
film swiped testSwiped
xcrun simctl shutdown $ID; xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b | tail -1; sleep 20
film reboot testReboot
for n in first back killed swiped reboot; do python3 iphone/strip.py $n; done
