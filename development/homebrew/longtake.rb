# Written by development/writeHomebrew.mjs of longtake-app/longtake for each release.
class Longtake < Formula
  desc "Video player built around mpv"
  homepage "https://longtakeplayer.com"
  url "{address}"
  version "{version}"
  sha256 "{checksum}"
  license "GPL-3.0-only"

  depends_on "node@24" => :build
  depends_on "rust" => :build
  depends_on macos: :sonoma
  depends_on "mpv"

  def install
    system "npm", "ci"
    system "npx", "tauri", "build", "--bundles", "app"
    prefix.install "src-tauri/target/release/bundle/macos/Longtake.app"
    bin.write_exec_script prefix/"Longtake.app/Contents/MacOS/longtake"
  end

  def caveats
    <<~TEXT
      Longtake starts with `longtake`. To have it in the Applications folder as well:
        ln -sf #{opt_prefix}/Longtake.app /Applications/
    TEXT
  end

  test do
    facts = prefix/"Longtake.app/Contents/Info.plist"
    told = shell_output("plutil -extract CFBundleShortVersionString raw #{facts}")
    assert_equal version.to_s, told.strip
  end
end
