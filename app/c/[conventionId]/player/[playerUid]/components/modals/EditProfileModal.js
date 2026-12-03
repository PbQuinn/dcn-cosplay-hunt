"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Modal } from "@/lib/modals/Modal";
import { InputRow } from "@/lib/visual/InputRow";
import Avatar from "../ui/Avatar";
import { PhotoModal } from "./PhotoModal";

export function EditProfileModal({ hunter, photoUrl, onClose }) {
    const [isInvisible, setIsInvisible] = useState(Boolean(hunter?.invisible));
    const [showPhotoModal, setShowPhotoModal] = useState(false);
    const [selectedPhotoUrl, setSelectedPhotoUrl] = useState(photoUrl || null);
    const [saving, setSaving] = useState(false);

    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setSelectedPhotoUrl(URL.createObjectURL(file));
    };

    const handleRemovePhoto = () => {
        setSelectedPhotoUrl(null);
    };

    const handlePhotoDeleted = () => {
        setSelectedPhotoUrl(null);
        setIsInvisible(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setSaving(true);
        // TODO: Wire up your profile update action here
        setSaving(false);
        onClose?.();
    };

    return (
        <Modal
            labelledBy="profile-edit-title"
            onClose={() => onClose?.()}
            backdropClassName="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            panelClassName="relative max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 py-5"
            handleClassName=""
        >
            <h2 id="profile-edit-title" className="font-display text-2xl text-parchment mb-4">
                Edit Profile
            </h2>

            <form onSubmit={handleSubmit}>
                <div className="grid w-full min-h-0 grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                    <section className="flex min-h-0 min-w-0 h-full w-full flex-col items-center justify-between gap-4 p-1 text-center">
                        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
                            {!isInvisible && selectedPhotoUrl ? (
                                <button
                                    type="button"
                                    onClick={() => setShowPhotoModal(true)}
                                    className="group flex w-full flex-col items-center gap-1.5 rounded-2xl transition-transform active:scale-95 focus:outline-none focus:ring-2 focus:ring-parchment/50"
                                >
                                    <Avatar
                                        src={selectedPhotoUrl}
                                        name={hunter?.character || hunter?.name}
                                        className="w-full aspect-square cursor-pointer rounded-2xl text-lg transition-opacity group-hover:opacity-90"
                                    />
                                    <span className="font-body text-xs text-parchment/60 group-hover:text-parchment/85">
                                        Click to expand photo
                                    </span>
                                </button>
                            ) : (
                                <Avatar
                                    src={isInvisible ? null : selectedPhotoUrl}
                                    name={isInvisible ? hunter?.name : hunter?.character || hunter?.name}
                                    className="w-full aspect-square rounded-2xl text-lg"
                                />
                            )}
                        </div>

                        <div className="w-full shrink-0 text-left">
                            <label className="eyebrow mb-2 block" htmlFor="photo">
                                Change photo
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    id="photo"
                                    name="photo"
                                    type="file"
                                    accept="image/*"
                                    disabled={isInvisible || saving}
                                    onChange={handlePhotoChange}
                                    className="block w-full rounded-lg border border-parchment/10 bg-parchment/5 p-2 text-sm text-parchment/70 file:mr-3 file:rounded-md file:border-0 file:bg-parchment/10 file:px-3 file:py-1.5 file:text-sm file:text-parchment disabled:opacity-50"
                                />
                                <button
                                    type="button"
                                    aria-label="Delete photo"
                                    disabled={!selectedPhotoUrl || isInvisible || saving}
                                    onClick={handleRemovePhoto}
                                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600/80 text-white transition hover:bg-red-600 active:scale-95 disabled:opacity-40"
                                >
                                    <X size={20} strokeWidth={3} />
                                </button>
                            </div>
                        </div>
                    </section>

                    <section className="flex h-full w-full flex-col justify-center py-2">
                        <div className="w-full">
                            <span className="eyebrow mb-2 block">Hunter Details</span>
                            <dl className="grid w-full grid-cols-[max-content_minmax(0,1fr)]">
                                <InputRow
                                    label="Nickname"
                                    value={hunter?.name}
                                    name="name"
                                    placeholder="Name on leaderboard"
                                    required={true}
                                />
                                <InputRow
                                    label="Socials"
                                    value={hunter?.contact}
                                    name="contact"
                                    placeholder="@handle or contact"
                                />
                                <InputRow
                                    label="About"
                                    value={hunter?.description}
                                    name="description"
                                    placeholder="Short bio"
                                    type="textarea"
                                />
                                <InputRow
                                    label="Invisible"
                                    value={isInvisible}
                                    name="invisible"
                                    type="checkbox"
                                    onChange={(e) => setIsInvisible(e.target.checked)}
                                />
                                <InputRow
                                    label="Character"
                                    value={hunter?.character}
                                    name="character"
                                    placeholder="Character name"
                                    required={!isInvisible}
                                />
                                <InputRow
                                    label="Series"
                                    value={hunter?.series}
                                    name="series"
                                    placeholder="Anime, game, movie, etc."
                                    required={!isInvisible}
                                />
                            </dl>
                        </div>
                    </section>
                </div>

                <div className="mt-8 mb-2 flex flex-wrap items-center justify-center gap-4">
                    <button
                        type="button"
                        onClick={() => onClose?.()}
                        className="btn-secondary px-4 py-2 text-sm"
                        disabled={saving}
                    >
                        Cancel
                    </button>
                    <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={saving}>
                        {saving ? "Saving..." : "Submit changes"}
                    </button>
                </div>
            </form>

            {/* Full Photo Modal (includes delete confirmation modal) */}
            <PhotoModal
                open={showPhotoModal}
                hunterUid={hunter?.app_uid}
                photoUrl={selectedPhotoUrl}
                characterName={hunter?.character}
                onClose={() => {
                    setShowPhotoModal(false);
                }}
                onPhotoDeleted={handlePhotoDeleted}
            />
        </Modal>
    );
}