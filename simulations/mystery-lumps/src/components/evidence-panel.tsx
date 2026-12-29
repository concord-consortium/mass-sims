import { DataSubsection } from "@concord-consortium/mass-sims-shared";
import clsx from "clsx";
import { currentMass, examine, formatMass, lastSeen, observe } from "../model/observe";
import { LUMP_ASSIGNMENT, LUMP_IDS, type LumpId, startingMass } from "../model/substances";
import { TESTS } from "../model/tests";
import type { Trial } from "../model/trial";

import "./evidence-panel.scss";

/**
 * Everything observed in this trial, as a table: a row per sample, what was noticed before its
 * test beside what was noticed after. This is the only place a result survives once the lump has
 * left the bench, so it is both the running record and — since the sim asks for no
 * identification — the deliverable a student copies onto the paper assignment.
 *
 * A test records only the mass after it. The Pre Test side fills in only if the student used
 * Look and feel first; a dash there is the gap in their plan, not something to fill in for them.
 */
export function EvidencePanel({
  trial,
  runningLump = null,
}: {
  trial: Trial;
  /** The lump whose test is still under way, so its outcome isn't known yet. */
  runningLump?: LumpId | null;
}) {
  const rows = LUMP_IDS.map((lump) => {
    const record = trial.lumps[lump];
    const substance = LUMP_ASSIGNMENT[lump];
    const { result, examined } = record;

    const pre: Side = { notes: [], mass: null };
    if (examined.before) {
      pre.notes.push({ key: "examined", text: examine(substance).caption });
      pre.mass = startingMass(lump);
    }

    const post: Side = { notes: [], mass: null };
    if (result) {
      const { label } = TESTS[result.test];
      if (lump === runningLump) {
        post.notes.push({ key: "result", label, text: "Running…" });
      } else {
        post.notes.push({ key: "result", label, text: observe(substance, result.test).caption });
        if (examined.after) {
          post.notes.push({ key: "examined", text: examine(substance, result).caption });
        }
        post.mass = currentMass(lump, record);
      }
    }

    return { lump, visual: lastSeen(substance, record), pre, post };
  }).filter((r) => r.pre.notes.length > 0 || r.post.notes.length > 0);

  return (
    <DataSubsection title="Observations">
      {rows.length === 0 ? (
        <p className="evidence-empty">
          Nothing observed yet. Put a lump on the bench and look at it.
        </p>
      ) : (
        <table className="evidence-table" aria-label="Observations">
          <thead>
            <tr>
              <th scope="col">Pre Test</th>
              <th scope="col">Post Test</th>
            </tr>
          </thead>
          {rows.map((row) => (
            <tbody key={row.lump}>
              <tr>
                <th scope="rowgroup" colSpan={2}>
                  <span className="evidence-head">
                    <span
                      className={clsx("evidence-blob", `visual-${row.visual}`)}
                      aria-hidden="true"
                    />
                    Sample {row.lump}
                  </span>
                </th>
              </tr>
              <tr>
                <Notes notes={row.pre.notes} />
                <Notes notes={row.post.notes} />
              </tr>
              {/* A row of its own, so the two masses line up however long the notes run. */}
              <tr className="evidence-mass">
                <Mass grams={row.pre.mass} />
                <Mass grams={row.post.mass} />
              </tr>
            </tbody>
          ))}
        </table>
      )}
    </DataSubsection>
  );
}

interface Note {
  key: string;
  label?: string;
  text: string;
}

/** What is on record from one side of a lump's test. */
interface Side {
  notes: Note[];
  mass: number | null;
}

function Mass({ grams }: { grams: number | null }) {
  return (
    <td>
      <strong>Mass: </strong>
      {grams === null ? "—" : formatMass(grams)}
    </td>
  );
}

function Notes({ notes }: { notes: Note[] }) {
  return (
    <td>
      {notes.length === 0
        ? "—"
        : notes.map(({ key, label, text }) => (
            <p className="evidence-note" key={key}>
              {label ? <strong>{label}: </strong> : null}
              {text}
            </p>
          ))}
    </td>
  );
}
