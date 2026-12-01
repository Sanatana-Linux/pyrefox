{
  description = "Vaporfox: Linux-only Firefox fork (dev shells)";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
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
        build = pkgs.mkShell {
          inputsFrom = [ pkgs.firefox-unwrapped ];
          packages = with pkgs; [
            nodejs_24
            esbuild
            typescript
            python3
          ];
        };
      });
    };
}
