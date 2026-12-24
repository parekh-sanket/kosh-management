#!/bin/zsh -e
# Makes the answers of the iPhone app (Swift) that parity.test.ts compares with. Needs the Swift project next to this folder.
cd ${0:A:h}/..; app=../expense-manager; box=node_modules/.parity; mkdir -p $box
swiftc -O -swift-version 5 -sdk /Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk -target arm64-apple-macos26.0 -j 4 -o $box/ask $app/Expenses/Core/*.swift $app/MacPreview/DemoData.swift tests/parity/main.swift
$box/ask $box/six.json 6 & $box/ask $box/years.json 36 & wait
