import { LitElement, css, html, customElement, repeat } from "@umbraco-cms/backoffice/external/lit";
import { UmbElementMixin } from "@umbraco-cms/backoffice/element-api";
import { CspConstants } from "@/constants";
import { cspEditPolicyPath } from "@/paths";
import { openAddNodePolicy } from "../modals/open-add-node-policy.js";

@customElement('umb-csp-section-dashboard')
export class UmbCspSectionDashboardElement extends UmbElementMixin(LitElement) {

  override render() {
    return html`
      <uui-box headline="CSP Manager">
        <div class="dashboard-content">
          <div class="welcome-section">
            <h2>Content Security Policy Management</h2>
            <p>Welcome to the CSP Manager. Use the tree navigation on the left to manage your Content Security Policy settings for front-end and back-office environments, and for individual sites and pages with node policies.</p>
          </div>
          
          <div class="info-cards">
            <uui-card>
              <div class="card-content">
                <h3>Front-end CSP</h3>
                <p>Configure Content Security Policy for your website visitors. This controls what resources can be loaded on your public-facing pages.</p>
                <uui-button
                  look="primary"
                  href=${cspEditPolicyPath(CspConstants.policyTypes.frontend.value)}
                  label="Configure Front-end CSP"
                >
                  Configure Front-end CSP
                </uui-button>
              </div>
            </uui-card>

            <uui-card>
              <div class="card-content">
                <h3>Back-office CSP</h3>
                <p>Configure Content Security Policy for the Umbraco back-office. This controls what resources can be loaded in the admin interface.</p>
                <uui-button
                  look="primary"
                  href=${cspEditPolicyPath(CspConstants.policyTypes.backoffice.value)}
                  label="Configure Back-office CSP"
                >
                  Configure Back-office CSP
                </uui-button>
              </div>
            </uui-card>

            <uui-card>
              <div class="card-content">
                <h3>Node policies</h3>
                <p>Give a site or a page its own policy, for all cultures or for one. A node policy belongs to a content node and either replaces the policy that node inherits or adds sources to it, for the node alone or for the pages below it as well. Existing node policies are under Frontend in the tree, where their content sits in the Content tree.</p>
                <uui-button
                  look="primary"
                  label=${this.localize.term("cspManagerNodePolicy_addAction")}
                  @click=${() => openAddNodePolicy(this)}
                >
                  ${this.localize.term("cspManagerNodePolicy_addAction")}
                </uui-button>
              </div>
            </uui-card>
          </div>

          ${this.#renderTreeKey()}

          <div class="help-section">
            <h3>About Content Security Policy</h3>
            <p>Content Security Policy (CSP) is a security standard which helps prevent cross-site scripting (XSS), clickjacking and other code injection attacks. It works by restricting the sources from which content can be loaded.</p>
            <p>
              <a href="https://content-security-policy.com/" target="_blank">
                Learn more about CSP at content-security-policy.com
              </a>
            </p>
          </div>
        </div>
      </uui-box>
    `;
  }

  // The key to the tree under Frontend: the same icons and signs as the tree (`tree/tree-data-source.ts`,
  // `entity-signs/manifest.ts`), each with what it means.
  #renderTreeKey() {
    const items = [
      { mark: "content", icon: CspConstants.icons.contentNode, text: "cspManagerTreeKey_content" },
      { mark: "culture", icon: CspConstants.icons.culturePolicy, text: "cspManagerTreeKey_culture" },
      { mark: "faded", icon: CspConstants.icons.contentNode, text: "cspManagerTreeKey_faded", faded: true },
      { mark: "not-in-use", icon: CspConstants.icons.orphanedPoliciesFolder, text: "cspManagerTreeKey_notInUse" },
    ];
    const signs = [
      { mark: "complete", icon: CspConstants.signs.complete, label: "cspManagerNodePolicy_signComplete", text: "cspManagerTreeKey_complete" },
      { mark: "extend", icon: CspConstants.signs.extend, label: "cspManagerNodePolicy_signExtend", text: "cspManagerTreeKey_extend" },
      { mark: "node-only", icon: CspConstants.signs.nodeOnly, label: "cspManagerNodePolicy_signNodeOnly", text: "cspManagerTreeKey_nodeOnly" },
      { mark: "inactive", icon: CspConstants.signs.inactive, label: "cspManagerNodePolicy_signInactive", text: "cspManagerTreeKey_inactive" },
    ];

    return html`
      <div class="tree-key" data-mark="csp-tree-key">
        <h3>${this.localize.term("cspManagerTreeKey_headline")}</h3>
        <p>${this.localize.term("cspManagerTreeKey_intro")}</p>
        <dl>
          ${repeat(items, (item) => item.mark, (item) => html`
            <dt data-mark="csp-tree-key-${item.mark}"><umb-icon class=${item.faded ? "faded" : ""} name=${item.icon}></umb-icon></dt>
            <dd>${this.localize.term(item.text)}</dd>
          `)}
        </dl>
        <h4>${this.localize.term("cspManagerTreeKey_signsHeadline")}</h4>
        <dl>
          ${repeat(signs, (sign) => sign.mark, (sign) => html`
            <dt data-mark="csp-tree-key-${sign.mark}"><umb-icon class="sign" name=${sign.icon}></umb-icon></dt>
            <dd><strong>${this.localize.term(sign.label)}</strong>: ${this.localize.term(sign.text)}</dd>
          `)}
        </dl>
      </div>
    `;
  }

  static override styles = [
    css`
      :host {
        display: block;
        padding: var(--uui-size-layout-1);
      }

      .dashboard-content {
        max-width: 1200px;
        margin: 0 auto;
      }

      .welcome-section {
        margin-bottom: var(--uui-size-space-6);
      }

      .welcome-section h2 {
        margin: 0 0 var(--uui-size-space-3) 0;
        color: var(--uui-color-text);
        font-size: 1.5rem;
        font-weight: 400;
      }

      .welcome-section p {
        margin: 0;
        color: var(--uui-color-text-alt);
        font-size: 1rem;
        line-height: 1.5;
      }

      .info-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
        gap: var(--uui-size-space-5);
        margin-bottom: var(--uui-size-space-6);
      }

      /* The cards share the row's height: a column that fills the card keeps every button on its bottom edge. */
      .card-content {
        display: flex;
        flex-direction: column;
        flex: 1;
        box-sizing: border-box;
        padding: var(--uui-size-space-4);
      }

      .card-content uui-button {
        margin-top: auto;
        align-self: flex-start;
      }

      .card-content h3 {
        margin: 0 0 var(--uui-size-space-3) 0;
        color: var(--uui-color-text);
        font-size: 1.2rem;
        font-weight: 500;
      }

      .card-content p {
        margin: 0 0 var(--uui-size-space-4) 0;
        color: var(--uui-color-text-alt);
        line-height: 1.4;
      }

      .tree-key {
        margin-bottom: var(--uui-size-space-6);
      }

      .tree-key h3 {
        margin: 0 0 var(--uui-size-space-3) 0;
        color: var(--uui-color-text);
        font-size: 1.1rem;
        font-weight: 500;
      }

      .tree-key h4 {
        margin: var(--uui-size-space-4) 0 var(--uui-size-space-2) 0;
        color: var(--uui-color-text);
        font-size: 1rem;
        font-weight: 500;
      }

      .tree-key p {
        margin: 0 0 var(--uui-size-space-3) 0;
        color: var(--uui-color-text-alt);
        line-height: 1.4;
      }

      .tree-key dl {
        display: grid;
        grid-template-columns: max-content 1fr;
        gap: var(--uui-size-space-2) var(--uui-size-space-4);
        align-items: center;
        margin: 0;
      }

      .tree-key dt {
        display: flex;
        justify-content: center;
        font-size: 1.1rem;
      }

      .tree-key dd {
        margin: 0;
        color: var(--uui-color-text-alt);
        line-height: 1.4;
      }

      .tree-key dd strong {
        color: var(--uui-color-text);
        font-weight: 500;
      }

      /* As the tree fades it (csp-tree-item.element.ts). */
      .tree-key umb-icon.faded {
        opacity: 0.6;
      }

      /* Signs are small in the tree; here they stand alone, a little smaller than an item icon. */
      .tree-key umb-icon.sign {
        font-size: 0.85em;
      }

      .help-section {
        background: var(--uui-color-surface-alt);
        padding: var(--uui-size-space-4);
        border-radius: var(--uui-border-radius);
      }

      .help-section h3 {
        margin: 0 0 var(--uui-size-space-3) 0;
        color: var(--uui-color-text);
        font-size: 1.1rem;
        font-weight: 500;
      }

      .help-section p {
        margin: 0 0 var(--uui-size-space-2) 0;
        color: var(--uui-color-text-alt);
        line-height: 1.4;
      }

      .help-section p:last-child {
        margin-bottom: 0;
      }
    `
  ];
}

export default UmbCspSectionDashboardElement;

declare global {
  interface HTMLElementTagNameMap {
    'umb-csp-section-dashboard': UmbCspSectionDashboardElement;
  }
}