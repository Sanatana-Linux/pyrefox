// Firefox ships Lit inside omni.ja; these are the parts the pages use.
declare module "chrome://global/content/vendor/lit.all.mjs" {
  export type TemplateResult = { readonly _$litType$: unknown };
  export const html: (strings: TemplateStringsArray, ...values: unknown[]) => TemplateResult;
  export const nothing: unique symbol;
  export class LitElement extends HTMLElement {
    requestUpdate(): void;
    readonly updateComplete: Promise<boolean>;
    protected createRenderRoot(): Element | ShadowRoot;
    protected render(): unknown;
    protected updated(changed?: unknown): void;
    connectedCallback(): void;
    disconnectedCallback(): void;
  }
}

declare module "chrome://global/content/lit-utils.mjs" {
  import { LitElement } from "chrome://global/content/vendor/lit.all.mjs";
  export class MozLitElement extends LitElement {}
}
