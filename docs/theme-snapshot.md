# Theme snapshot

theme/ is a copy of /etc/nixos/external/firefox at commit c62db8b plus its uncommitted changes on 2026-12-01, without .git, .opencode and node_modules.
It is the source the fork ports from. Refresh it with:

    rsync -a --delete --exclude .git --exclude .opencode --exclude node_modules /etc/nixos/external/firefox/ ~/vaporfox/theme/
