#!/usr/bin/env bash
# Builds SDR-Advanced.exe, on Linux, macOS or Windows (Git Bash). Needs Go:  bash installers/windows-exe/build.sh [VERSION]
set -eu
cd "$(dirname "$0")"
version="${1:-$(git log -1 --format=%cd --date=format:%Y.%-m.%-d)}"      # the date of the last change: 2026.12.27
rm -rf app && mkdir app
for f in ../../app/*; do case "$f" in */test|*/tools) ;; *) cp -R "$f" app/ ;; esac; done
go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64 --file-version "$version.0" --product-version "$version.0"
go vet . && go test .
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -X main.version=$version" -o SDR-Advanced.exe .
ls -l SDR-Advanced.exe
