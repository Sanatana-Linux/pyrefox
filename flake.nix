{
  description = "Pyrefox: Linux-only Firefox fork";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
      info = builtins.fromJSON (builtins.readFile ./pyrefox.json);
      version = info.version.base;
    in
    {
      packages = forAllSystems (pkgs:
        let
          inherit (pkgs) lib;
          fs = lib.fileset;

          # Pages, chrome bundle and startup modules (esbuild), i.e. npm run build.
          chrome = pkgs.stdenvNoCC.mkDerivation {
            pname = "pyrefox-chrome";
            version = info.version.displayVersion;
            src = fs.toSource {
              root = ./.;
              fileset = fs.unions [
                ./src
                ./src/chrome/styles
                ./src/chrome/assets
                ./package.json
                ./.opencode/tools/build-chrome.mjs
                ./.opencode/tools/build-pages.mjs
              ];
            };
            nativeBuildInputs = [ pkgs.nodejs_24 pkgs.esbuild ];
            buildPhase = ''
              runHook preBuild
              node .opencode/tools/build-pages.mjs
              node .opencode/tools/build-chrome.mjs
              runHook postBuild
            '';
            installPhase = ''
              runHook preInstall
              mkdir -p $out
              cp -r dist/chrome dist/modules $out/
              runHook postInstall
            '';
          };

          srcTree = fs.toSource { root = ./src; fileset = ./src; };

          ourPatches =
            map (n: ./patches + "/${n}")
              (lib.sort lib.lessThan
                (lib.filter (lib.hasSuffix ".patch") (lib.attrNames (builtins.readDir ./patches))));

          unwrapped =
            ((pkgs.buildMozillaMach {
              pname = "pyrefox";
              inherit version;
              packageVersion = info.version.displayVersion;
              binaryName = info.binaryName;
              applicationName = info.name;
              branding = "browser/branding/pyrefox";
              # Pinned to the 161.0 tarball; update the hash when pyrefox.json's base changes.
              src = pkgs.fetchurl {
                url = "mirror://mozilla/firefox/releases/${version}/source/firefox-${version}.source.tar.xz";
                hash = "sha512-1Faxy51RT1vpDsm0EE3FVF38OkqGJuLYYv3GC26Mdpq/s3BF/8er0fivze9O7Lpn96s2fYSW+643Riar11ZjHQ==";
              };
              extraPatches = ourPatches;
              # Same staging as vf patch: src/ trees, then the built chrome and modules.
              extraPostPatch = ''
                # Copies come from the read-only Nix store; --no-preserve=mode
                # gives every copied file and directory umask perms (u+w), so
                # the mkdir below into a copied-in dir doesn't hit EACCES.
                cp -r --no-preserve=mode ${srcTree}/browser/. browser/
                cp -r --no-preserve=mode ${srcTree}/toolkit/. toolkit/
                dest=browser/components/pyrefox/content
                rm -rf "$dest"
                mkdir -p "$dest"
                cp -r --no-preserve=mode ${chrome}/chrome/content/. "$dest"/
                cp --no-preserve=mode ${chrome}/modules/*.sys.mjs browser/components/pyrefox/
              '';
              meta = {
                description = "Linux-only Firefox fork with the Pyrefox theme built in";
                homepage = info.urls.homepage;
                license = lib.licenses.mpl20;
                platforms = lib.platforms.linux;
                mainProgram = info.binaryName;
                maxSilent = 14400;
              };
            }).override {
              # Full LTO and PGO need far more RAM and time than a desktop build allows.
              enableLTO = false;
              enablePGO = false;
              enableCrashReporter = false;
              # 00-pyrefox.js sets xpinstall.signatures.required=false and
              # extensions.autoDisableScopes=0; both need these to take effect.
              enableAddonSigning = false;
              enableAddonSideload = true;
            }).overrideAttrs (old: {
              # Firefox 161 needs NSS 3.133 / NSPR 4.40; nixpkgs has older ones,
              # so build the copies bundled in the source tree.
              configureFlags = lib.subtractLists [ "--with-system-nss" "--with-system-nspr" ] old.configureFlags;
              buildInputs = lib.filter (p: !(lib.elem (lib.getName p) [ "nss" "nspr" ])) old.buildInputs;
            });

          wrapped = pkgs.wrapFirefox unwrapped { };
        in
        {
          pyrefox-chrome = chrome;
          pyrefox-unwrapped = unwrapped;
          pyrefox = wrapped;
          default = wrapped;
        });

      devShells = forAllSystems (pkgs: {
        # Page, chrome and module builds (esbuild + tsc).
        default = pkgs.mkShell {
          packages = with pkgs; [
            nodejs_24
            esbuild
            typescript
            haxe
          ];
        };
        # Gecko builds: nixpkgs' own Firefox build inputs (clang, rust, cbindgen,
        # nasm, gtk3, ...), so mach never bootstraps toolchains into ~/.mozbuild.
        build = let
          # Match the LLVM that rustc is built against, as nixpkgs' Firefox does.
          llvm = pkgs.rustc.llvmPackages;
        in pkgs.mkShell {
          inputsFrom = [ pkgs.firefox-unwrapped ];
          packages = with pkgs; [
            nodejs_24
            esbuild
            typescript
            python3
            llvm.clang
          ];
          # inputsFrom does not carry nixpkgs' configure flags; the mozconfigs
          # read these for --with-clang-path / --with-libclang-path (bindgen).
          VF_CLANG = "${llvm.clang}/bin/clang";
          VF_LIBCLANG = "${pkgs.lib.getLib llvm.libclang}/lib";
        };
      });
    };
}
