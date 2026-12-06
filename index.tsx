/*
 * ServerNotes, a Vencord plugin
 * Copyright (c) 2026 lucas.vmm
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import * as DataStore from "@api/DataStore";
import { classNameFactory } from "@utils/css";
import definePlugin from "@utils/types";
import { Guild, RenderModalProps } from "@vencord/discord-types";
import { GuildStore, Menu, Modal, openModal, useState } from "@webpack/common";

export const AUTHOR = { name: "lucas.vmm", id: 418195992605884427n };

const KEY = "ServerNotes_v1";
const cl = classNameFactory("vc-sn-");

interface Note { text: string; updated: number; }
let notes: Record<string, Note> = {};

async function save(guildId: string, text: string) {
    if (text.trim()) notes[guildId] = { text, updated: Date.now() };
    else delete notes[guildId];
    await DataStore.set(KEY, notes);
}

function NoteModal({ guild, modalProps }: { guild: Guild; modalProps: RenderModalProps; }) {
    const [text, setText] = useState(notes[guild.id]?.text ?? "");
    const [saved, setSaved] = useState(true);

    return (
        <Modal {...modalProps} size="md" title={`Notes · ${guild.name}`} subtitle="Only you can see these. Saved on this computer."
            actions={[
                { text: saved ? "Saved ✓" : "Save", variant: "secondary", onClick: () => save(guild.id, text).then(() => setSaved(true)) },
                { text: "Close", variant: "primary", onClick: () => { void save(guild.id, text); modalProps.onClose(); } }
            ]}>
            <textarea
                className={cl("textarea")}
                rows={12}
                autoFocus
                placeholder="Rules to remember, who to talk to, event dates, invite links…"
                value={text}
                onChange={e => { setText(e.currentTarget.value); setSaved(false); }}
                onBlur={() => save(guild.id, text).then(() => setSaved(true))}
            />
        </Modal>
    );
}

function AllNotesModal({ modalProps }: { modalProps: RenderModalProps; }) {
    const list = Object.entries(notes).sort((a, b) => b[1].updated - a[1].updated);
    return (
        <Modal {...modalProps} size="md" title="Server notes" subtitle={`${list.length} server${list.length === 1 ? "" : "s"} with notes. Click one to edit.`}
            actions={[{ text: "Close", variant: "primary", onClick: modalProps.onClose }]}>
            <div className={cl("list")}>
                {list.length === 0 && <p className={cl("empty")}>No notes yet. Right-click a server and pick "Server Notes".</p>}
                {list.map(([id, note]) => {
                    const guild = GuildStore.getGuild(id);
                    return (
                        <button key={id} className={cl("row")} disabled={!guild} onClick={() => guild && openNote(guild)}>
                            <span className={cl("name")}>{guild?.name ?? "Server you left"}</span>
                            <span className={cl("preview")}>{note.text.split("\n")[0].slice(0, 120)}</span>
                        </button>
                    );
                })}
            </div>
        </Modal>
    );
}

const openNote = (guild: Guild) => openModal(props => <NoteModal guild={guild} modalProps={props} />);
const openAll = () => openModal(props => <AllNotesModal modalProps={props} />);

const patch: NavContextMenuPatchCallback = (children, { guild }: { guild?: Guild; }) => {
    if (!guild) return;
    children.push(
        <Menu.MenuItem
            id="vc-server-notes"
            label={notes[guild.id] ? "Server Notes 📝" : "Server Notes"}
            action={() => openNote(guild)}
        />
    );
};

export default definePlugin({
    name: "ServerNotes",
    description: "Private notes for each server (rules, contacts, dates…). Right-click a server to write; /notes lists them all.",
    tags: ["Servers", "Utility"],
    authors: [AUTHOR],
    searchTerms: ["notes", "memo", "server", "private"],

    contextMenus: { "guild-context": patch, "guild-header-popout": patch },
    toolboxActions: { "Server notes": openAll },
    commands: [{
        name: "notes",
        description: "List your private server notes",
        execute: () => { openAll(); }
    }],

    async start() {
        notes = (await DataStore.get<Record<string, Note>>(KEY)) ?? {};
    }
});
