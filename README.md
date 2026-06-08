# GNOME Color Picker

A GNOME Shell extension that adds a panel color picker. It lets you click anywhere on the screen, copies the selected color as an HTML hex value like `#4A90E2`, and keeps the last 10 picked colors in the menu. Selecting a history entry copies that value again.

## Install for development

```sh
mkdir -p ~/.local/share/gnome-shell/extensions/gnome-color-picker@local
cp extension.js metadata.json stylesheet.css ~/.local/share/gnome-shell/extensions/gnome-color-picker@local/
```

Restart GNOME Shell or log out and back in, then enable it:

```sh
gnome-extensions enable gnome-color-picker@local
```

On Wayland, log out and back in after installing or changing extension files.

## Package

```sh
gnome-extensions pack --force
```
