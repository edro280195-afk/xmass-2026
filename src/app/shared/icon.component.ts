import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const ICONS = {
  home: 'M3.5 11 12 4l8.5 7M5.5 9.8V20h4.7v-5.5h3.6V20h4.7V9.8',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5',
  gift: 'M5 11.5V20h14v-8.5M3.5 7.5h17v4h-17zM12 7.5V20M12 7.5C9.5 7.5 7.5 6.7 7.5 5.2c0-2.3 3.4-2.2 4.5 2.3 1.1-4.5 4.5-4.6 4.5-2.3 0 1.5-2 2.3-4.5 2.3z',
  camera: 'M4 8h3.2L9 5.5h6L16.8 8H20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  more: 'M5 13a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM12 13a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM19 13a1 1 0 1 1 0-2 1 1 0 0 1 0 2z',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9.5 5.5 16 12l-6.5 6.5',
  arrow: 'M4 12h15M13 5.5l6.5 6.5-6.5 6.5',
  pin: 'M12 21s7-6.1 7-11.4A7 7 0 0 0 5 9.6C5 14.9 12 21 12 21zM12 12.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z',
  navigate: 'M20.5 3.5 3.5 10.8l7.2 2.5 2.5 7.2z',
  calendar: 'M5 5.5h14a1 1 0 0 1 1 1V20H4V6.5a1 1 0 0 1 1-1zM4 10h16M8.5 3v5M15.5 3v5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.3l3.4 2',
  plus: 'M12 5v14M5 12h14',
  check: 'M4.5 12.5 10 18 19.5 6.5',
  x: 'M6 6l12 12M18 6 6 18',
  trash: 'M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
  share: 'M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V20h14v-7.5',
  copy: 'M9 9h11v11H9zM5.5 15H4V4h11v1.5',
  chat: 'M4 20l1.3-3.9A8 8 0 1 1 8 18.8zM8.5 10.5h7M8.5 13.7h4.5',
  users: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.4-3.7 3-5.8 6.5-5.8s6.1 2.1 6.5 5.8M16 4.8a3.3 3.3 0 0 1 0 6.4M17.5 14.5c2.4.6 3.8 2.6 4 5.5',
  music: 'M9 18V6l11-2.5V16M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  wallet: 'M18 7.5V4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14V7.5H6a2 2 0 0 1-2-2M16 13.8h.5',
  dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.1M15.5 8.5h.1M12 12h.1M8.5 15.5h.1M15.5 15.5h.1',
  settings: 'M4 7h9M18 7h2M4 17h2M11 17h9M15.5 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  logout: 'M10 4H5v16h5M15 8l4.5 4-4.5 4M19.5 12H9.5',
  heart: 'M12 20s-8.5-4.9-8.5-10.8A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 8.5 1.8C20.5 15.1 12 20 12 20z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20.5 20.5 16 16',
  edit: 'M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5zM14.5 6l3.5 3.5',
  refresh: 'M20 12a8 8 0 1 1-2.4-5.7M20 3.5V8h-4.5',
  image: 'M4 5h16v14H4zM4 16.5l5-5 4 4 2.5-2.5 4.5 4.5M15.5 9.5h.1',
  upload: 'M12 16V4M7 8.5l5-5 5 5M4 15v5h16v-5',
  download: 'M12 4v12M7 11.5l5 5 5-5M4 15v5h16v-5',
  external: 'M14 4h6v6M20 4l-9 9M19 14v6H4V5h6',
  backspace: 'M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5',
  play: 'M8 5.5v13l11-6.5z',
  pause: 'M9 5v14M15 5v14',
  stop: 'M7 7h10v10H7z',
  skipPrev: 'M6 6v12M18 6l-9 6 9 6z',
  skipNext: 'M18 6v12M6 6l9 6-9 6z',
  volumeOn: 'M11 5L6 9H3v6h3l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  volumeOff: 'M11 5L6 9H3v6h3l5 4V5zM16 9l5 6M21 9l-5 6',
  video: 'M3.5 7.5h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 2 15V9a1.5 1.5 0 0 1 1.5-1.5zM16 10.5l5-3v9l-5-3z',
  grid: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  type: 'M5 6h14M12 6v13M9 19h6',
  sparkles: 'M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3zM5 17l.8 2.2L8 20l-2.2.8L5 23l-.8-2.2L2 20l2.2-.8L5 17zM19 14l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z',
  zap: 'M13 2L4.5 13.5H12L11 22l8.5-11.5H12L13 2z',
  frame: 'M4 4h16v16H4zM8 8h8v8H8z',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21.500h4M12 5V3',
  eye: 'M2.5 12S6 5.5 12 5.5 21.500 12 21.500 12 18 18.500 12 18.500 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
} as const;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg
      [attr.class]="size()"
      viewBox="0 0 24 24"
      [attr.fill]="filled() ? 'currentColor' : 'none'"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input('h-5 w-5');
  readonly filled = input(false);
  readonly path = computed(() => ICONS[this.name()]);
}
