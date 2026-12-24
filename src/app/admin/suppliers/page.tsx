import type { Metadata } from "next";
import { connection } from "next/server";

import { saveSupplier } from "@/app/admin/actions";
import {
  importSupplierDraftAction,
  saveSupplierAdapterAction,
  testSupplierConnectionAction,
} from "@/app/admin/suppliers/actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { allRows, getDb } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import type { SupplierRow } from "@/lib/store/types";
import {
  getSecretStatuses,
  mergeAdapterConfig,
} from "@/lib/suppliers/config";
import {
  getSupplierAdapter,
  listSupplierAdapters,
} from "@/lib/suppliers/registry";
import type {
  SupplierAdapter,
  SupplierConfigFieldDescriptor,
} from "@/lib/suppliers/types";

export const metadata: Metadata = { title: "Suppliers" };

function SupplierFields({
  supplier,
}: {
  supplier?: SupplierRow;
}) {
  return (
    <>
      {supplier ? <input type="hidden" name="id" value={supplier.id} /> : null}
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`supplier-name-${supplier?.id ?? "new"}`}>
            Name *
          </label>
          <input
            id={`supplier-name-${supplier?.id ?? "new"}`}
            name="name"
            className={styles.input}
            defaultValue={supplier?.name ?? ""}
            maxLength={120}
            required
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`supplier-email-${supplier?.id ?? "new"}`}>
            Email
          </label>
          <input
            id={`supplier-email-${supplier?.id ?? "new"}`}
            name="email"
            type="email"
            className={styles.input}
            defaultValue={supplier?.email ?? ""}
            maxLength={254}
            placeholder="orders@supplier.example"
          />
          <p className={styles.helpText}>
            Purchase orders are emailed here. Leave blank until the contact is confirmed.
          </p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`supplier-lead-${supplier?.id ?? "new"}`}>
            Lead time (days)
          </label>
          <input
            id={`supplier-lead-${supplier?.id ?? "new"}`}
            name="lead_time_days"
            type="number"
            min={0}
            max={365}
            step={1}
            className={styles.input}
            defaultValue={supplier?.lead_time_days ?? 0}
            required
          />
        </div>
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.label} htmlFor={`supplier-notes-${supplier?.id ?? "new"}`}>
            Notes
          </label>
          <textarea
            id={`supplier-notes-${supplier?.id ?? "new"}`}
            name="notes"
            className={styles.input}
            defaultValue={supplier?.notes ?? ""}
            maxLength={2000}
            rows={3}
            placeholder="Account contact, order cut-offs, anything to remember before emailing a PO."
          />
        </div>
      </div>
    </>
  );
}

function ConfigField({
  supplierId,
  field,
  value,
}: {
  supplierId: string;
  field: SupplierConfigFieldDescriptor;
  value: unknown;
}) {
  const inputId = `cfg-${supplierId}-${field.key}`;

  if (field.type === "boolean") {
    const checked = Boolean(value);
    return (
      <div className={`${styles.field} ${styles.fieldFull}`}>
        <label className={styles.checkRow} htmlFor={inputId}>
          <input
            id={inputId}
            name={field.key}
            type="checkbox"
            defaultChecked={checked}
          />
          <span>{field.label}</span>
        </label>
        {field.helpText ? <p className={styles.helpText}>{field.helpText}</p> : null}
      </div>
    );
  }

  if (field.type === "select" && field.options) {
    const selected = typeof value === "string" ? value : String(field.defaultValue);
    return (
      <div className={styles.field}>
        <label className={styles.label} htmlFor={inputId}>
          {field.label}
        </label>
        <select
          id={inputId}
          name={field.key}
          className={styles.input}
          defaultValue={selected}
        >
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {field.helpText ? <p className={styles.helpText}>{field.helpText}</p> : null}
      </div>
    );
  }

  if (field.type === "number") {
    const numeric =
      typeof value === "number" && Number.isFinite(value)
        ? value
        : Number(field.defaultValue);
    return (
      <div className={styles.field}>
        <label className={styles.label} htmlFor={inputId}>
          {field.label}
        </label>
        <input
          id={inputId}
          name={field.key}
          type="number"
          step="any"
          className={styles.input}
          defaultValue={numeric}
        />
        {field.helpText ? <p className={styles.helpText}>{field.helpText}</p> : null}
      </div>
    );
  }

  const text = typeof value === "string" ? value : String(value ?? field.defaultValue ?? "");
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={inputId}>
        {field.label}
      </label>
      <input
        id={inputId}
        name={field.key}
        type="text"
        className={`${styles.input} ${styles.inputMono}`}
        defaultValue={text}
      />
      {field.helpText ? <p className={styles.helpText}>{field.helpText}</p> : null}
    </div>
  );
}

function resolveAdapterForSupplier(
  supplier: SupplierRow,
  adapters: SupplierAdapter[],
): SupplierAdapter | undefined {
  const kind = supplier.adapter_kind ?? "manual";
  return getSupplierAdapter(kind) ?? adapters[0];
}

export default async function AdminSuppliersPage() {
  await connection();
  const [db, env] = await Promise.all([getDb(), getEnv()]);
  const suppliers = await allRows<SupplierRow>(
    db.prepare("SELECT * FROM suppliers ORDER BY name ASC"),
  );
  const adapters = listSupplierAdapters();

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / SUPPLIERS</p>
          <h1 className={styles.pageTitle}>Suppliers</h1>
          <p className={styles.pageLede}>
            Suppliers fulfil selected variants via email POs or registered adapters. API secrets
            stay in Worker environment bindings and never touch D1.
          </p>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="new-supplier-title">
        <h2 id="new-supplier-title" className={styles.sectionTitle}>
          Add a supplier
        </h2>
        <AdminForm action={saveSupplier} className={styles.stackForm}>
          <SupplierFields />
          <div className={styles.formActions}>
            <button type="submit" className="btn btnPrimary">
              Add supplier
            </button>
          </div>
        </AdminForm>
      </section>

      {suppliers.length > 0 ? (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Adapter</th>
                  <th scope="col">Secrets</th>
                  <th scope="col">Email</th>
                  <th scope="col">Lead time</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier) => {
                  const adapter = resolveAdapterForSupplier(supplier, adapters);
                  const secretStatuses = adapter ? getSecretStatuses(adapter, env) : [];
                  return (
                    <tr key={supplier.id}>
                      <td>{supplier.name}</td>
                      <td className={styles.mono}>
                        {adapter ? adapter.label : supplier.adapter_kind ?? "manual"}
                      </td>
                      <td>
                        {secretStatuses.length === 0 ? (
                          <span className={`chip ${styles.chipOk}`}>None required</span>
                        ) : (
                          <div className={styles.formActions}>
                            {secretStatuses.map((item) => (
                              <span
                                key={String(item.key)}
                                className={`chip ${item.configured ? styles.chipOk : styles.chipPending}`}
                              >
                                {String(item.key)}: {item.configured ? "Configured" : "Missing"}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className={styles.mono}>{supplier.email || "—"}</td>
                      <td>{supplier.lead_time_days} days</td>
                      <td className={styles.muted}>{supplier.notes || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.stackForm}>
            {suppliers.map((supplier) => {
              const adapter = resolveAdapterForSupplier(supplier, adapters);
              const mergedConfig = adapter
                ? mergeAdapterConfig(adapter, supplier.config_json)
                : {};
              const secretStatuses = adapter ? getSecretStatuses(adapter, env) : [];

              return (
                <section
                  key={supplier.id}
                  className={styles.sectionPanel}
                  aria-labelledby={`supplier-heading-${supplier.id}`}
                >
                  <div className={styles.repeatHead}>
                    <h2 id={`supplier-heading-${supplier.id}`} className={styles.sectionTitle}>
                      {supplier.name}
                    </h2>
                    <span className={`chip ${styles.chipDraft}`}>
                      {adapter ? adapter.kind : supplier.adapter_kind ?? "manual"}
                    </span>
                  </div>

                  {adapter ? (
                    <>
                      <p className={styles.sectionText}>{adapter.description}</p>

                      <div className={styles.formActions}>
                        {secretStatuses.length === 0 ? (
                          <span className={`chip ${styles.chipOk}`}>
                            No secret env vars required
                          </span>
                        ) : (
                          secretStatuses.map((item) => (
                            <span
                              key={String(item.key)}
                              className={`chip ${item.configured ? styles.chipOk : styles.chipPending}`}
                            >
                              {String(item.key)}: {item.configured ? "Configured" : "Missing"}
                            </span>
                          ))
                        )}
                      </div>

                      <AdminForm
                        action={saveSupplierAdapterAction}
                        className={styles.stackForm}
                      >
                        <input type="hidden" name="supplier_id" value={supplier.id} />
                        <div className={styles.formGrid}>
                          <div className={styles.field}>
                            <label
                              className={styles.label}
                              htmlFor={`adapter-kind-${supplier.id}`}
                            >
                              Adapter
                            </label>
                            <select
                              id={`adapter-kind-${supplier.id}`}
                              name="adapter_kind"
                              className={styles.input}
                              defaultValue={supplier.adapter_kind ?? adapter.kind}
                            >
                              {adapters.map((entry) => (
                                <option key={entry.kind} value={entry.kind}>
                                  {entry.label} ({entry.kind})
                                </option>
                              ))}
                            </select>
                            <p className={styles.helpText}>
                              Save settings after switching adapters to load the new adapter&apos;s
                              configuration fields.
                            </p>
                          </div>

                          {adapter.capabilities.webhooks ? (
                            <div className={styles.field}>
                              <span className={styles.label}>Inbound Webhooks</span>
                              <label
                                className={styles.checkRow}
                                htmlFor={`webhook-enabled-${supplier.id}`}
                              >
                                <input
                                  id={`webhook-enabled-${supplier.id}`}
                                  name="webhook_enabled"
                                  type="checkbox"
                                  defaultChecked={supplier.webhook_enabled === 1}
                                />
                                <span>Enable webhook updates</span>
                              </label>
                              <p className={styles.helpText}>
                                Endpoint: /api/webhooks/suppliers/{adapter.kind}
                              </p>
                            </div>
                          ) : null}

                          {adapter.configSchema.map((field) => (
                            <ConfigField
                              key={field.key}
                              supplierId={supplier.id}
                              field={field}
                              value={mergedConfig[field.key]}
                            />
                          ))}
                        </div>

                        <div className={styles.formActions}>
                          <button type="submit" className="btn btnPrimary">
                            Save adapter settings
                          </button>
                        </div>
                      </AdminForm>

                      <div className={styles.formActions}>
                        <AdminForm
                          action={testSupplierConnectionAction}
                          className={styles.inlineForm}
                        >
                          <input type="hidden" name="supplier_id" value={supplier.id} />
                          <button type="submit" className="btn">
                            Test Connection
                          </button>
                        </AdminForm>
                      </div>

                      {adapter.capabilities.catalogLookup ? (
                        <AdminForm
                          action={importSupplierDraftAction}
                          className={styles.searchForm}
                        >
                          <input type="hidden" name="supplier_id" value={supplier.id} />
                          <div className={styles.field}>
                            <label
                              className={styles.label}
                              htmlFor={`import-query-${supplier.id}`}
                            >
                              Import Draft Product ({adapter.label})
                            </label>
                            <input
                              id={`import-query-${supplier.id}`}
                              name="query"
                              className={`${styles.input} ${styles.inputMono}`}
                              placeholder="Part number, SKU, or catalog query"
                              required
                            />
                          </div>
                          <button type="submit" className="btn">
                            Import Draft
                          </button>
                        </AdminForm>
                      ) : null}
                    </>
                  ) : null}

                  <details className={styles.detailsBox}>
                    <summary>Edit contact &amp; PO details for {supplier.name}</summary>
                    <AdminForm action={saveSupplier} className={styles.detailsForm}>
                      <SupplierFields supplier={supplier} />
                      <div className={styles.formActions}>
                        <button type="submit" className="btn">
                          Save supplier
                        </button>
                      </div>
                    </AdminForm>
                  </details>
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <div className={styles.emptyState}>
          <p>
            No suppliers yet. Add one when a variant will be fulfilled by someone else — until
            then every variant can be set to fulfil-yourself.
          </p>
        </div>
      )}
    </div>
  );
}
