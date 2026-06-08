import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Screenshot from 'resource:///org/gnome/shell/ui/screenshot.js';

const HISTORY_LIMIT = 10;

const ColorPickerIndicator = GObject.registerClass(
class ColorPickerIndicator extends PanelMenu.Button {
    _init(extension) {
        super._init(0.0, extension.metadata.name, false);

        this._extension = extension;
        this._history = [];
        this._pickPixel = null;

        this.add_child(new St.Icon({
            icon_name: 'color-select-symbolic',
            style_class: 'system-status-icon',
        }));

        this._historyFile = Gio.File.new_for_path(GLib.build_filenamev([
            GLib.get_user_config_dir(),
            'gnome-color-picker',
            'history.json',
        ]));

        this._loadHistory();
        this._buildMenu();
    }

    _buildMenu() {
        this.menu.removeAll();

        const pickItem = new PopupMenu.PopupMenuItem(_('Pick Color'));
        pickItem.connect('activate', () => this._startPicking());
        this.menu.addMenuItem(pickItem);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        if (this._history.length === 0) {
            const emptyItem = new PopupMenu.PopupMenuItem(_('No colors picked yet'), {
                reactive: false,
                can_focus: false,
            });
            emptyItem.label.add_style_class_name('gnome-color-picker-muted');
            this.menu.addMenuItem(emptyItem);
            return;
        }

        for (const color of this._history) {
            const item = new PopupMenu.PopupBaseMenuItem();
            const swatch = new St.Widget({
                style_class: 'gnome-color-picker-swatch',
                style: `background-color: ${color};`,
            });
            const label = new St.Label({
                text: color,
                y_align: Clutter.ActorAlign.CENTER,
            });

            item.add_child(swatch);
            item.add_child(label);
            item.connect('activate', () => this._copyColor(color, true));
            this.menu.addMenuItem(item);
        }
    }

    async _startPicking() {
        this.menu.close();

        if (this._pickPixel)
            return;

        const screenshot = new Shell.Screenshot();
        this._pickPixel = new Screenshot.PickPixel(screenshot);

        try {
            const color = await this._pickPixel.pickAsync();

            if (!color)
                return;

            const htmlColor = this._colorToHtml(color);
            this._addColor(htmlColor);
            this._copyColor(htmlColor, false);
            Main.notify(this._extension.metadata.name, _(`${htmlColor} copied to clipboard`));
        } catch (error) {
            console.error(`${this._extension.metadata.uuid}: ${error}`);
            Main.notify(this._extension.metadata.name, _('Could not pick color'));
        } finally {
            this._pickPixel = null;
        }
    }

    _colorToHtml(color) {
        const toByte = value => {
            if (!Number.isFinite(value))
                return 0;

            if (value <= 1)
                return Math.min(255, Math.max(0, Math.round(value * 255)));

            return Math.min(255, Math.max(0, Math.round(value)));
        };

        const red = toByte(color.red);
        const green = toByte(color.green);
        const blue = toByte(color.blue);

        return `#${[red, green, blue]
            .map(channel => channel.toString(16).padStart(2, '0'))
            .join('')
            .toUpperCase()}`;
    }

    _copyColor(color, notify) {
        St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, color);

        if (notify)
            Main.notify(this._extension.metadata.name, _(`${color} copied to clipboard`));
    }

    _addColor(color) {
        this._history = [
            color,
            ...this._history.filter(existing => existing !== color),
        ].slice(0, HISTORY_LIMIT);

        this._saveHistory();
        this._buildMenu();
    }

    _loadHistory() {
        try {
            const [, contents] = this._historyFile.load_contents(null);
            const parsed = JSON.parse(new TextDecoder().decode(contents));

            if (Array.isArray(parsed)) {
                this._history = parsed
                    .filter(color => /^#[0-9A-Fa-f]{6}$/.test(color))
                    .map(color => color.toUpperCase())
                    .slice(0, HISTORY_LIMIT);
            }
        } catch (error) {
            this._history = [];
        }
    }

    _saveHistory() {
        try {
            const directory = this._historyFile.get_parent();
            directory.make_directory_with_parents(null);
            this._historyFile.replace_contents(
                JSON.stringify(this._history, null, 2),
                null,
                false,
                Gio.FileCreateFlags.REPLACE_DESTINATION,
                null);
        } catch (error) {
            console.error(`${this._extension.metadata.uuid}: failed to save history: ${error}`);
        }
    }

});

export default class GnomeColorPickerExtension extends Extension {
    enable() {
        this._indicator = new ColorPickerIndicator(this);
        Main.panel.addToStatusArea(this.metadata.uuid, this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
