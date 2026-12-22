# Switches the EAS CLI to another Expo account (you type the credentials).
# Uses fnm so it works even when Node isn't on PATH in this shell.
Set-Location (Join-Path $PSScriptRoot '..')
fnm install 24.22.3 2>$null
fnm exec --using=24.22.3 cmd /c npx --yes eas-cli logout
fnm exec --using=24.22.3 cmd /c npx --yes eas-cli login
fnm exec --using=24.22.3 cmd /c npx --yes eas-cli whoami
