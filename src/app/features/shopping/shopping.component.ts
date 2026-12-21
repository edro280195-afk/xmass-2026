import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, formatMoney } from '../../core/format';
import { getInviteCode } from '../../core/invite';
import { EventConfig, FamilyGroup, ShoppingAction, ShoppingCategory, ShoppingItem } from '../../core/models';
import { sharePhoto } from '../../core/share-photo';
import { shareText, whatsappUrl } from '../../core/share-text';
import { TenantStateService } from '../../core/tenant-state.service';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { NotifyInviteComponent } from '../../shared/notify-invite.component';
import { SheetComponent } from '../../shared/sheet.component';
import { parseItems, plain } from './parse-items';
import { listImage, listSections, listText, whoBrings } from './share-list';

type Filter = 'all' | 'free' | 'mine';

const CATEGORY_LABELS: Record<ShoppingCategory, string> = {
  CENA: 'Cena',
  BEBIDAS: 'Bebidas',
  POSTRES: 'Postres',
  DESECHABLES: 'Hielo y desechables',
  DECORACION: 'Decoración',
  OTROS: 'Otras cosas',
};

/** Lo que casi nunca falta en una Nochebuena: se agrega con un toque. */
const IDEAS = [
  'Tamales',
  'Pavo',
  'Hielo',
  'Refrescos',
  'Ponche',
  'Pierna',
  'Ensalada de manzana',
  'Buñuelos',
  'Platos',
  'Vasos',
  'Servilletas',
  'Pastel',
  'Sidra',
  'Botana',
];

/** Cada cuánto se vuelve a leer, para ver lo que van anotando los demás. */
const REFRESH_MS = 20_000;

@Component({
  selector: 'app-shopping',
  imports: [
    FormsModule,
    RouterLink,
    FamilyAvatarComponent,
    IconComponent,
    NotifyInviteComponent,
    SheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">La lista</h1>
      <p class="lede rise mt-2" style="--i: 1">{{ summary() }}</p>

      @if (loadError()) {
        <p class="lede mt-6">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (loading()) {
        <div class="mt-6 space-y-3" aria-label="Cargando">
          <div class="skeleton h-14"></div>
          <div class="skeleton h-16"></div>
          <div class="skeleton h-16"></div>
        </div>
      } @else {
        <form class="rise mt-5 flex gap-2" style="--i: 2" (ngSubmit)="addDraft()">
          <input
            name="draft"
            class="field !min-h-14 !text-lg"
            enterkeyhint="send"
            autocomplete="off"
            maxlength="600"
            aria-label="Qué hace falta"
            placeholder="¿Qué hace falta?"
            [ngModel]="draft()"
            (ngModelChange)="draft.set($event)"
            (paste)="onPaste($event)"
          />
          <button
            type="submit"
            class="btn btn-primary !h-14 !w-14 shrink-0 !px-0"
            aria-label="Agregar a la lista"
            [disabled]="!draft().trim()"
          >
            <app-icon name="plus" size="h-7 w-7" />
          </button>
        </form>
        <p class="meta mt-2">Escribe y dale Enter. Puedes poner varias con comas: 3 bolsas de hielo, tamales.</p>

        @if (ideas().length > 0) {
          <p class="field-label mt-4">O agrégalo con un toque</p>
          <div class="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
            @for (idea of ideas(); track idea) {
              <button type="button" class="chip shrink-0 !gap-1.5" [disabled]="saving()" (click)="add(idea)">
                <app-icon name="plus" size="h-4 w-4" />
                {{ idea }}
              </button>
            }
          </div>
        }

        @if (items().length > 0) {
          <div class="mt-6 flex items-center justify-between gap-3">
            <p class="font-bold">{{ covered() }} de {{ items().length }} ya tienen quién</p>
            <button type="button" class="btn btn-light btn-sm shrink-0" (click)="openShare()">
              <app-icon name="share" size="h-4 w-4" />
              Compartir
            </button>
          </div>
          <div class="mt-2.5 h-2 overflow-hidden rounded-full bg-glacier-200/15" aria-hidden="true">
            <div
              class="h-full w-full origin-left rounded-full bg-glacier-300 transition-transform duration-700 ease-out"
              [style.transform]="'scaleX(' + covered() / items().length + ')'"
            ></div>
          </div>

          <div class="segmented mt-5" role="group" aria-label="Qué mostrar">
            <button type="button" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">Todo</button>
            <button type="button" [attr.aria-pressed]="filter() === 'free'" (click)="filter.set('free')">Falta quién</button>
            <button type="button" [attr.aria-pressed]="filter() === 'mine'" (click)="filter.set('mine')">Lo mío</button>
          </div>

          @if (totalCost() > 0 || unpricedCount() > 0) {
            <a
              routerLink="/gastos"
              class="mt-4 flex items-center gap-3 rounded-2xl border border-glacier-200/24 bg-night-800/75 px-4 py-3.5 transition-colors hover:bg-glacier-200/12"
            >
              <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-glacier-200/14 text-glacier-200">
                <app-icon name="wallet" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block font-bold">
                  @if (totalCost() > 0) {
                    Llevan {{ money(totalCost()) }} en compras
                  } @else {
                    Falta poner costos de compras
                  }
                </span>
                <span class="meta block">
                  @if (unpricedCount() > 0) {
                    {{ unpricedCount() === 1 ? 'Falta el costo de 1 compra' : 'Falta el costo de ' + unpricedCount() + ' compras' }} · Ver reparto
                  } @else {
                    Ver desglose y cómo quedar a mano
                  }
                </span>
              </span>
              <app-icon name="chevron" class="shrink-0 text-frost" />
            </a>
          }
        }

        @for (section of sections(); track section.id) {
          <section class="mt-8">
            <div class="mb-2.5 flex items-center justify-between gap-2">
              <h2 class="heading !text-xl">{{ section.title }}</h2>
              <span class="count-pill">{{ section.items.length }}</span>
            </div>
            <ul class="rows">
              @for (item of section.items; track item.id) {
                <li class="row animate-fade-in !gap-2.5 transition-colors hover:bg-glacier-200/[0.06]">
                  <button
                    type="button"
                    class="-ml-1.5 grid h-11 w-11 shrink-0 place-items-center"
                    [attr.aria-pressed]="item.status === 'PURCHASED'"
                    [attr.aria-label]="'Ya tenemos ' + item.title"
                    (click)="toggleDone(item)"
                  >
                    <span
                      class="grid h-7 w-7 place-items-center rounded-full border-2 transition duration-300"
                      [class]="
                        item.status === 'PURCHASED'
                          ? 'scale-105 border-snow bg-snow text-night-900'
                          : 'border-glacier-200/75 bg-night-950/35'
                      "
                    >
                      @if (item.status === 'PURCHASED') {
                        <app-icon name="check" size="h-4 w-4" />
                      }
                    </span>
                  </button>

                  <button type="button" class="min-h-11 min-w-0 flex-1 py-0.5 text-left" (click)="open(item)">
                    <span
                      class="block text-[1.0625rem] leading-snug font-bold break-words"
                      [class]="item.status === 'PURCHASED' ? 'text-frost line-through' : ''"
                    >
                      {{ item.title }}
                    </span>
                    <span class="meta block">{{ detail(item) }}</span>
                  </button>

                  @if (item.status === 'PENDING') {
                    <button type="button" class="btn btn-secondary btn-sm shrink-0" [disabled]="saving()" (click)="act(item, 'CLAIM_SELF')">
                      Yo lo llevo
                    </button>
                  } @else if (item.status === 'PURCHASED' && item.actualCost !== null) {
                    <button
                      type="button"
                      class="flex shrink-0 items-center gap-1.5 rounded-full border border-glacier-200/25 bg-glacier-200/12 px-3 py-1.5 text-sm font-bold text-snow transition-colors hover:bg-glacier-200/20"
                      [attr.aria-label]="'Costo de ' + item.title + ': ' + money(item.actualCost)"
                      (click)="canManage(item) ? openCostPrompt(item) : open(item)"
                    >
                      {{ money(item.actualCost) }}
                    </button>
                  } @else if (item.status === 'PURCHASED' && canManage(item)) {
                    <button
                      type="button"
                      class="btn btn-light btn-sm shrink-0"
                      [disabled]="saving()"
                      (click)="openCostPrompt(item)"
                    >
                      <app-icon name="plus" size="h-4 w-4" />
                      Costo
                    </button>
                  } @else if (item.claimedByFamilyId) {
                    <button
                      type="button"
                      class="flex shrink-0 items-center gap-1 rounded-full py-1 pl-1 text-frost"
                      [attr.aria-label]="'Ver detalles de ' + item.title"
                      (click)="open(item)"
                    >
                      <app-family-avatar
                        [emblem]="item.claimedByFamilyEmoji ?? 'snowflake'"
                        [color]="familyColor(item.claimedByFamilyId)"
                        size="sm"
                      />
                      <app-icon name="chevron" size="h-4 w-4" />
                    </button>
                  }
                </li>
              }
            </ul>
          </section>
        } @empty {
          <p class="lede mt-10 text-center">{{ emptyText() }}</p>
        }

        <app-notify-invite class="section" reason="Entérate cuando alguien anote o aparte algo." />
      }
    </div>

    @if (selected(); as item) {
      <app-sheet [title]="item.title" (closed)="selected.set(null)">
        <p class="lede">{{ detail(item) }}</p>

        <div class="mt-5 grid gap-2.5">
          @if (item.status === 'PENDING') {
            <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="act(item, 'CLAIM_SELF')">Yo lo llevo</button>
            <button type="button" class="btn btn-secondary" [disabled]="saving()" (click)="act(item, 'CLAIM_FAMILY')">Lo lleva mi casa</button>
          } @else if (item.status === 'CLAIMED' && canManage(item)) {
            <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="markPurchasedWithCost(item)">Ya lo compré</button>
          }
        </div>

        @if (item.status !== 'PENDING' && canManage(item)) {
          <form class="mt-6 rounded-2xl border border-glacier-200/20 bg-night-950/35 p-4" (ngSubmit)="saveExpense(item)">
            <label class="field-label" for="item-cost">
              @if (item.actualCost !== null) {
                Costo anotado ({{ money(item.actualCost) }})
              } @else {
                ¿Cuánto costó? Se suma al reparto de gastos
              }
            </label>
            <div class="flex gap-2">
              <div class="relative flex-1">
                <span class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-bold text-night-700/75">$</span>
                <input
                  id="item-cost"
                  name="cost"
                  type="number"
                  inputmode="decimal"
                  min="0.01"
                  step="0.01"
                  class="field !pl-8"
                  placeholder="250"
                  [ngModel]="cost()"
                  (ngModelChange)="cost.set($event)"
                />
              </div>
              <button type="submit" class="btn btn-primary shrink-0" [disabled]="saving() || !cost() || cost()! <= 0">
                {{ item.actualCost !== null ? 'Actualizar' : 'Guardar' }}
              </button>
            </div>
            @if (item.expenseId) {
              <button type="button" class="link mt-1 !min-h-9 text-sm !text-berry-300" [disabled]="saving()" (click)="clearExpense(item)">
                Quitar costo de los gastos
              </button>
            }
          </form>
        }

        <form class="mt-6" (ngSubmit)="saveDetails(item)">
          <label class="field-label" for="item-quantity">¿Cuánto?</label>
          <input id="item-quantity" name="quantity" class="field" maxlength="40" placeholder="3 bolsas" [ngModel]="editQuantity()" (ngModelChange)="editQuantity.set($event)" />
          <label class="field-label mt-3" for="item-notes">Nota</label>
          <input id="item-notes" name="notes" class="field" maxlength="140" placeholder="Que sea sin azúcar" [ngModel]="editNotes()" (ngModelChange)="editNotes.set($event)" />
          <button type="submit" class="btn btn-secondary mt-3 w-full" [disabled]="saving()">Guardar cambios</button>
        </form>

        @if (item.status !== 'PENDING' && canManage(item)) {
          <button type="button" class="link mt-4" [disabled]="saving()" (click)="act(item, 'UNCLAIM')">
            Ya no lo llevamos, dejarlo libre
          </button>
        }

        @if (auth.isAdmin() || item.createdByMemberId === auth.member()?.id) {
          <button type="button" class="link mt-2 !flex !text-berry-300" (click)="remove(item)">
            <app-icon name="trash" />
            Quitar de la lista
          </button>
        }
      </app-sheet>
    }

    @if (buyingItem(); as item) {
      <app-sheet [title]="item.actualCost !== null ? 'Costo de ' + item.title : '¿Cuánto costó?'" (closed)="buyingItem.set(null)">
        <p class="lede">
          <strong>{{ item.title }}</strong> se suma a los gastos para repartirlo entre las familias al final.
        </p>

        <form class="mt-5" (ngSubmit)="confirmBuyWithCost(item)">
          <label class="field-label" for="buy-cost">Costo total</label>
          <div class="relative">
            <span class="font-display pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-bold text-night-700/75">$</span>
            <input
              id="buy-cost"
              name="buyCost"
              type="number"
              inputmode="decimal"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              class="field font-display !pl-10 !text-2xl font-bold"
              [ngModel]="buyCost()"
              (ngModelChange)="buyCost.set($event)"
            />
          </div>

          <p class="meta mt-3">Queda anotado a nombre de {{ payerAlias(item) }}.</p>

          <button
            type="submit"
            class="btn btn-primary mt-3 w-full"
            [disabled]="saving() || !buyCost() || buyCost()! <= 0"
          >
            {{ buyCost() && buyCost()! > 0 ? 'Guardar con costo (' + money(buyCost()!) + ')' : 'Guardar costo' }}
          </button>
        </form>

        @if (item.status !== 'PURCHASED') {
          <button
            type="button"
            class="btn btn-secondary mt-2.5 w-full"
            [disabled]="saving()"
            (click)="confirmBuyWithoutCost(item)"
          >
            Marcar comprado sin costo (lo pongo después)
          </button>
        } @else if (item.expenseId) {
          <button
            type="button"
            class="link mt-3 w-full justify-center !text-berry-300"
            [disabled]="saving()"
            (click)="clearExpense(item)"
          >
            Quitar costo de los gastos
          </button>
        }
      </app-sheet>
    }

    @if (sharing()) {
      <app-sheet title="Compartir la lista" (closed)="sharing.set(false)">
        <div class="segmented" role="group" aria-label="Qué mandar">
          <button type="button" [attr.aria-pressed]="!onlyMissing()" (click)="onlyMissing.set(false)">Toda la lista</button>
          <button type="button" [attr.aria-pressed]="onlyMissing()" (click)="onlyMissing.set(true)">Solo lo que falta</button>
        </div>
        <p class="meta mt-3 max-h-40 overflow-y-auto rounded-2xl bg-night-950/60 p-4 break-words whitespace-pre-line">{{ message() }}</p>

        <a class="btn btn-primary mt-4 w-full" [href]="whatsapp()" target="_blank" rel="noopener">
          <app-icon name="chat" />
          Mandar por WhatsApp
        </a>
        <button type="button" class="btn btn-secondary mt-2.5 w-full" (click)="shareElsewhere()">
          <app-icon name="share" />
          Messenger u otra app
        </button>
        <div class="mt-2.5 grid grid-cols-2 gap-2.5">
          <button type="button" class="btn btn-secondary !px-3" [disabled]="saving()" (click)="shareImage()">
            <app-icon name="image" />
            Como foto
          </button>
          <button type="button" class="btn btn-secondary !px-3" (click)="copy()">
            <app-icon name="copy" />
            Copiar
          </button>
        </div>
      </app-sheet>
    }
  `,
})
export class ShoppingComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly tenant = inject(TenantStateService);
  private readonly feedback = inject(FeedbackService);

  readonly money = formatMoney;
  readonly items = signal<ShoppingItem[]>([]);
  private readonly families = signal<FamilyGroup[]>([]);
  private readonly eventTitle = signal('Navidad');
  private readonly eventInviteCode = signal('');
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly filter = signal<Filter>('all');
  readonly draft = signal('');

  readonly selected = signal<ShoppingItem | null>(null);
  readonly cost = signal<number | null>(null);
  readonly editQuantity = signal('');
  readonly editNotes = signal('');

  readonly buyingItem = signal<ShoppingItem | null>(null);
  readonly buyCost = signal<number | null>(null);

  readonly sharing = signal(false);
  readonly onlyMissing = signal(false);

  private timer: ReturnType<typeof setInterval> | undefined;

  readonly covered = computed(() => this.items().filter((i) => i.status !== 'PENDING').length);
  readonly totalCost = computed(() =>
    this.items().reduce((sum, i) => sum + (i.actualCost ?? 0), 0),
  );
  readonly unpricedCount = computed(
    () => this.items().filter((i) => i.status === 'PURCHASED' && i.actualCost === null).length,
  );

  readonly summary = computed(() => {
    const total = this.items().length;
    const free = total - this.covered();
    if (this.loading() || total === 0) return 'Anoten lo que hace falta y cada quien aparta lo suyo.';
    if (free === 0) return 'Todo tiene quién lo lleve. Qué buen equipo.';
    return free === 1 ? 'Solo falta quién lleve 1 cosa.' : `Falta quién lleve ${free} cosas.`;
  });

  /** Las ideas que todavía no están anotadas. */
  readonly ideas = computed(() => {
    const listed = this.items().map((item) => plain(item.title));
    return IDEAS.filter((idea) => !listed.some((title) => title.includes(plain(idea))));
  });

  readonly sections = computed(() => {
    const familyId = this.auth.family()?.id;
    const filter = this.filter();
    const visible = this.items().filter((item) => {
      if (filter === 'free') return item.status === 'PENDING';
      if (filter === 'mine') return item.claimedByFamilyId === familyId;
      return true;
    });
    return [
      { id: 'PENDING', title: 'Falta quién lo lleve' },
      { id: 'CLAIMED', title: 'Ya tiene quién' },
      { id: 'PURCHASED', title: 'Ya está comprado' },
    ]
      .map((section) => {
        const items = visible.filter((i) => i.status === section.id);
        // Lo recién escrito sale hasta arriba, junto a la caja donde se escribió.
        return { ...section, items: section.id === 'PENDING' ? items.reverse() : items };
      })
      .filter((section) => section.items.length > 0);
  });

  readonly emptyText = computed(() => {
    if (this.items().length === 0) return 'Todavía no hay nada. Escribe lo primero arriba.';
    return this.filter() === 'free' ? 'No queda nada libre.' : 'Tu casa todavía no aparta nada.';
  });

  readonly message = computed(() => {
    const code = this.eventInviteCode() || getInviteCode();
    const link = `${window.location.origin}/compras${code ? `?invitacion=${code}` : ''}`;
    return listText(this.eventTitle(), listSections(this.items(), this.onlyMissing()), link);
  });
  readonly whatsapp = computed(() => whatsappUrl(this.message()));

  async ngOnInit(): Promise<void> {
    await this.load();
    this.timer = setInterval(() => void this.refreshQuietly(), REFRESH_MS);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  async load(): Promise<void> {
    this.loadError.set('');
    const cachedItems = this.tenant.getCached<ShoppingItem[]>('shopping');
    const cachedFamilies = this.tenant.getCached<FamilyGroup[]>('families');
    const cachedEvent = this.tenant.getCached<EventConfig>('event');
    if (cachedItems && cachedFamilies && cachedEvent) {
      this.items.set(cachedItems);
      this.families.set(cachedFamilies);
      this.eventTitle.set(cachedEvent.title);
      this.eventInviteCode.set(cachedEvent.inviteCode ?? '');
      this.loading.set(false);
    }
    try {
      const [items, families, event] = await Promise.all([
        this.api.getShopping(),
        this.api.getFamilies(),
        this.api.getEvent(),
      ]);
      this.items.set(items);
      this.families.set(families);
      this.eventTitle.set(event.title);
      this.eventInviteCode.set(event.inviteCode ?? '');
      this.loading.set(false);
    } catch (error) {
      if (this.loading()) {
        this.loadError.set(errorMessage(error, 'No se pudo cargar la lista.'));
      }
    }
  }

  familyColor(familyId: string | null): string {
    return this.families().find((f) => f.id === familyId)?.accentColor ?? '#0284c7';
  }

  payerAlias(item: ShoppingItem): string {
    return item.claimedByFamilyAlias ?? this.auth.family()?.alias ?? 'tu casa';
  }

  detail(item: ShoppingItem): string {
    const parts: string[] = [];
    if (item.quantity && item.quantity !== '1') parts.push(item.quantity);
    const who = whoBrings(item) || 'alguien';
    if (item.status === 'CLAIMED') parts.push(`Lo lleva ${who}`);
    else if (item.status === 'PURCHASED') {
      parts.push(`Lo compró ${who}`);
      if (item.actualCost === null) parts.push('Sin costo');
    } else parts.push(CATEGORY_LABELS[item.category]);
    if (item.notes) parts.push(item.notes);
    return parts.join(' · ');
  }

  /** Solo quien lo apartó (o su casa) y el organizador pueden cambiarlo. */
  canManage(item: ShoppingItem): boolean {
    return this.auth.isAdmin() || item.claimedByFamilyId === this.auth.family()?.id;
  }

  open(item: ShoppingItem): void {
    this.cost.set(item.actualCost ?? item.estimatedCost);
    this.editQuantity.set(item.quantity === '1' ? '' : item.quantity);
    this.editNotes.set(item.notes);
    this.selected.set(item);
  }

  openCostPrompt(item: ShoppingItem): void {
    this.buyCost.set(item.actualCost ?? item.estimatedCost);
    this.buyingItem.set(item);
  }

  markPurchasedWithCost(item: ShoppingItem): void {
    this.selected.set(null);
    this.openCostPrompt(item);
  }

  /** Pegar una lista con varios renglones la agrega completa. */
  onPaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!/\n/.test(text.trim())) return;
    event.preventDefault();
    void this.add(text);
  }

  async addDraft(): Promise<void> {
    const text = this.draft().trim();
    if (!text) return;
    // Se limpia de una vez para escribir lo siguiente; si falla, regresa.
    this.draft.set('');
    if (!(await this.add(text))) this.draft.set(text);
  }

  async add(text: string): Promise<boolean> {
    const items = parseItems(text);
    if (items.length === 0) return false;
    const message =
      items.length === 1 ? `${items[0].title} ya está en la lista` : `Agregamos ${items.length} cosas`;
    const done = await this.change(() => this.api.addShoppingItems(items), message);
    if (done) this.filter.set('all');
    return done;
  }

  async toggleDone(item: ShoppingItem): Promise<void> {
    // Lo que apartó otra casa no se palomea por accidente.
    if (item.status !== 'PENDING' && !this.canManage(item)) {
      this.open(item);
      return;
    }
    if (item.status === 'PURCHASED') {
      await this.change(() => this.api.setShoppingStatus(item.id, 'CLAIMED'));
    } else {
      this.openCostPrompt(item);
    }
  }

  async confirmBuyWithCost(item: ShoppingItem): Promise<void> {
    const amount = Number(this.buyCost());
    if (!amount || amount <= 0) return;

    const done = await this.change(
      () => this.recordItemExpense(item, amount),
      item.actualCost !== null ? 'Costo actualizado' : `${item.title}: comprado y sumado a gastos`,
    );
    if (done) this.buyingItem.set(null);
  }

  async confirmBuyWithoutCost(item: ShoppingItem): Promise<void> {
    const done = await this.change(
      () => this.api.updateShoppingItem(item.id, 'MARK_PURCHASED'),
      `${item.title}: marcado como comprado`,
    );
    if (done) this.buyingItem.set(null);
  }

  async act(item: ShoppingItem, action: ShoppingAction): Promise<void> {
    const messages: Record<ShoppingAction, string> = {
      CLAIM_SELF: 'Apartado a tu nombre',
      CLAIM_FAMILY: 'Apartado para tu casa',
      UNCLAIM: 'Quedó libre',
      MARK_PURCHASED: 'Marcado como comprado',
    };
    if (await this.change(() => this.api.updateShoppingItem(item.id, action), messages[action])) {
      this.selected.set(null);
    }
  }

  async saveDetails(item: ShoppingItem): Promise<void> {
    const details = { quantity: this.editQuantity().trim(), notes: this.editNotes().trim() };
    if (await this.change(() => this.api.updateShoppingDetails(item.id, details), 'Guardado')) {
      this.selected.set(null);
    }
  }

  async saveExpense(item: ShoppingItem): Promise<void> {
    const amount = Number(this.cost());
    if (!amount || amount <= 0) return;

    const done = await this.change(
      () => this.recordItemExpense(item, amount),
      item.actualCost !== null ? 'Costo actualizado' : 'Gasto anotado',
    );
    if (done) this.selected.set(null);
  }

  async clearExpense(item: ShoppingItem): Promise<void> {
    if (!item.expenseId) return;
    const done = await this.change(
      () => this.api.deleteExpense(item.expenseId!),
      'Costo quitado de los gastos',
    );
    if (done) {
      this.selected.set(null);
      this.buyingItem.set(null);
    }
  }

  private recordItemExpense(item: ShoppingItem, amount: number): Promise<unknown> {
    return this.api.createExpense({
      description: item.title,
      amount,
      shoppingItemId: item.id,
      ...(item.claimedByFamilyId
        ? {
            paidByFamilyId: item.claimedByFamilyId,
            paidByMemberId: item.claimedByMemberId,
          }
        : {}),
    });
  }

  async remove(item: ShoppingItem): Promise<void> {
    this.selected.set(null);
    const accepted = await this.feedback.confirm({
      title: 'Quitar de la lista',
      message: `"${item.title}" se borrará para todos.`,
      confirmLabel: 'Sí, quitarlo',
    });
    if (!accepted) return;
    await this.change(() => this.api.deleteShoppingItem(item.id), 'Quitado');
  }

  openShare(): void {
    this.onlyMissing.set(false);
    this.sharing.set(true);
  }

  async shareElsewhere(): Promise<void> {
    const result = await shareText(this.message());
    if (result === 'copied') this.feedback.success('Copiamos la lista. Pégala donde quieras.');
    if (result === 'failed') this.feedback.error(null, 'No se pudo compartir la lista');
  }

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.message());
      this.feedback.success('Lista copiada');
    } catch (error) {
      this.feedback.error(error, 'No se pudo copiar la lista');
    }
  }

  async shareImage(): Promise<void> {
    this.saving.set(true);
    try {
      const image = await listImage(this.eventTitle(), listSections(this.items(), this.onlyMissing()));
      await sharePhoto(image, 'lista.png');
    } catch (error) {
      this.feedback.error(error, 'No se pudo crear la imagen');
    }
    this.saving.set(false);
  }

  private async change(action: () => Promise<unknown>, message?: string): Promise<boolean> {
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await action();
      this.items.set(await this.api.getShopping());
    }, message);
    this.saving.set(false);
    return done;
  }

  private async refreshQuietly(): Promise<void> {
    if (document.visibilityState !== 'visible' || this.saving() || this.loading()) return;
    try {
      this.items.set(await this.api.getShopping());
    } catch {
      // Sin internet un momento: se intenta en la siguiente vuelta.
    }
  }
}
