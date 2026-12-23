/**
 * Minimal `obsidian` mock for Jest. Only what src/ actually uses at runtime
 * in tests. `moment` is the real moment package (already a transitive dep).
 * Type-only imports in src are erased by ts-jest and never hit this file.
 */
import momentLib from "moment";

export const moment = momentLib as unknown as typeof momentLib & {
	default: typeof momentLib;
};

export class TAbstractFile {
	path = "";
	name = "";
	parent: unknown = null;
	vault: unknown = null;
}

export class TFile extends TAbstractFile {
	extension = "";
	basename = "";
	stat = { ctime: 0, mtime: 0, size: 0 };
	constructor(path = "") {
		super();
		this.path = path;
		this.name = path.split("/").pop() ?? path;
		this.basename = this.name.replace(/\.[^/.]+$/, "");
		this.extension = this.name.includes(".")
			? (this.name.split(".").pop() ?? "")
			: "";
	}
}

export class TFolder extends TAbstractFile {
	children: TAbstractFile[] = [];
	isRoot(): boolean {
		return this.path === "/";
	}
}

export class Vault {
	getMarkdownFiles(): TFile[] {
		return [];
	}
	async read(_file: TFile): Promise<string> {
		return "";
	}
	async cachedRead(_file: TFile): Promise<string> {
		return "";
	}
	getFileByPath(_path: string): TFile | null {
		return null;
	}
	getAbstractFileByPath(_path: string): TAbstractFile | null {
		return null;
	}
	adapter = {
		exists: async (_p: string) => false,
		mkdir: async (_p: string) => undefined,
		read: async (_p: string) => "",
		write: async (_p: string, _data: string) => undefined,
		list: async (_p: string) => ({ files: [], folders: [] }),
		remove: async (_p: string) => undefined,
		getResourcePath: (_p: string) => "obsidian://vault",
	};
	on(_name: string, _cb: (...args: unknown[]) => unknown): unknown {
		return { unload: () => undefined };
	}
	off(): void {}
}

export class Workspace {
	on(_name: string, _cb: (...args: unknown[]) => unknown): unknown {
		return { unload: () => undefined };
	}
	off(): void {}
	getActiveFile(): TFile | null {
		return null;
	}
	getActiveViewOfType(_type: unknown): unknown {
		return null;
	}
	containerEl = { style: { setProperty: () => undefined } } as unknown as HTMLElement;
	async ensureSideLeaf(): Promise<unknown> {
		return null;
	}
	setActiveLeaf(): void {}
	getLeaf(): { openFile: () => Promise<void> } {
		return { openFile: async () => undefined };
	}
	getLeavesOfType(): unknown[] {
		return [];
	}
	iterateAllLeaves(_cb: (leaf: unknown) => void): void {}
	onLayoutReady(_cb: () => void): void {
		_cb();
	}
}

export class App {
	vault = new Vault();
	workspace = new Workspace();
	metadataCache = { getFileCache: () => null };
	fileManager = {};
}

export interface PluginManifest {
	id: string;
	name: string;
	version: string;
}

export class Component {
	loaded = false;
	registerEvent(_e: unknown): void {}
	registerInterval(_id: number): void {}
	registerDomEvent(_el: unknown, _ev: string, _cb: () => void): void {}
	addChild(_c: Component): void {}
	unload(): void {}
	onload(): void {}
}

export class PluginSettingTab extends Component {
	app: App;
	plugin: unknown;
	containerEl: { empty: () => void } = { empty: () => undefined };
	constructor(app: App, plugin: unknown) {
		super();
		this.app = app;
		this.plugin = plugin;
	}
	display(): void {}
}

export class Plugin extends Component {
	app: App;
	manifest: PluginManifest;
	private _data: unknown = undefined;
	constructor(app: App, manifest: PluginManifest) {
		super();
		this.app = app;
		this.manifest = manifest;
	}
	async loadData(): Promise<unknown> {
		return this._data;
	}
	async saveData(data: unknown): Promise<void> {
		this._data = data;
	}
	// test helpers
	__setData(data: unknown): void {
		this._data = data;
	}
	__getData(): unknown {
		return this._data;
	}
	addRibbonIcon(_icon: string, _title: string, _cb: () => void): unknown {
		return { addClass: () => undefined };
	}
	addCommand(_cmd: unknown): void {}
	addSettingTab(_tab: unknown): void {}
	registerView(_type: string, _factory: unknown): void {}
	registerMarkdownCodeBlockProcessor(_lang: string, _cb: unknown): void {}
	registerEditorExtension(_ext: unknown): void {}
}

export class Notice {
	static messages: string[] = [];
	constructor(message: string) {
		Notice.messages.push(message);
	}
	setMessage(_m: string): void {}
	hide(): void {}
}

export class MarkdownRenderChild extends Component {
	containerEl: HTMLElement;
	constructor(containerEl: HTMLElement) {
		super();
		this.containerEl = containerEl;
	}
	onunload(): void {}
}

export class MarkdownView extends Component {
	file: TFile | null = null;
	editor: unknown = null;
}

export class FileView extends Component {
	file: TFile | null = null;
}

export class Modal extends Component {
	app: App;
	contentEl = {} as HTMLElement;
	constructor(app: App) {
		super();
		this.app = app;
	}
	setTitle(_t: string): this {
		return this;
	}
	open(): void {}
	close(): void {}
}

export class Setting {
	contentEl: HTMLElement;
	constructor(el: HTMLElement) {
		this.contentEl = el;
	}
	setName(_n: string): this {
		return this;
	}
	setDesc(_d: string): this {
		return this;
	}
	setClass(_c: string): this {
		return this;
	}
	setHeading(): this {
		return this;
	}
	addText(_cb: (text: unknown) => void): this {
		_cb({});
		return this;
	}
	addButton(_cb: (btn: unknown) => void): this {
		_cb({});
		return this;
	}
	addSearch(_cb: (search: unknown) => void): this {
		_cb({});
		return this;
	}
	addToggle(_cb: (toggle: unknown) => void): this {
		_cb({});
		return this;
	}
	addDropdown(_cb: (dropdown: unknown) => void): this {
		_cb({});
		return this;
	}
	addSlider(_cb: (slider: unknown) => void): this {
		_cb({});
		return this;
	}
}

export class TextComponent {
	setValue(_v: string): this {
		return this;
	}
	setPlaceholder(_p: string): this {
		return this;
	}
	onChange(_cb: (value: string) => void): this {
		return this;
	}
}

export class ButtonComponent {
	setButtonText(_t: string): this {
		return this;
	}
	setCta(): this {
		return this;
	}
	setIcon(_i: string): this {
		return this;
	}
	setTooltip(_t: string): this {
		return this;
	}
	setClass(_c: string): this {
		return this;
	}
	onClick(_cb: () => void): this {
		return this;
	}
}

export class PopoverSuggest<T> extends Component {
	constructor(
		public app: App,
		public inputEl: HTMLElement,
	) {
		super();
	}
	getSuggestions(_query: string): T[] {
		return [];
	}
	renderSuggestion(_item: T, _el: HTMLElement): void {}
	selectSuggestion(_item: T): void {}
	close(): void {}
}

export abstract class AbstractInputSuggest<T> extends PopoverSuggest<T> {}

export class ItemView extends Component {
	leaf: unknown;
	constructor(leaf: unknown) {
		super();
		this.leaf = leaf;
	}
	getViewType(): string {
		return "";
	}
	getDisplayText(): string {
		return "";
	}
	getIcon(): string {
		return "";
	}
}

export class WorkspaceLeaf {
	view: unknown = null;
}

export class AbstractTextComponent<T> extends Component {
	setValue(_v: T): this {
		return this;
	}
	getValue(): T {
		return null as T;
	}
}

export function setIcon(_el: HTMLElement, _icon: string): void {}
export function addIcon(_id: string, _svg: string): void {}
export function debounce<T extends (...args: never[]) => void>(
	fn: T,
	_timeout: number,
): T {
	return fn;
}
export const apiVersion = "1.0.0";
export const Platform = {
	isDesktop: true,
	isMobile: false,
	isDesktopApp: true,
	isIosApp: false,
	isAndroidApp: false,
};
