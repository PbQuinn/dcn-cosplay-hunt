"use client";

import { useEffect, useState } from "react";
import { Eyebrow } from "../ui/Eyebrow";
import Avatar from "../ui/Avatar";
import { Modal } from "@/lib/modals/Modal";
import { updatePlayerVisibility } from "@/app/actions/player";
import { DetailRow } from "../ui/DetailedRow";
import ConfirmationModal from "@/lib/modals/ConfirmationModal";
import { EditProfileModal } from "./EditProfileModal";

export function HunterProfileContent({
    hunter,
    score,
    photoUrl,
    onClose,
    onPhotoDeleted,
    onProfileUpdated,
}) {
    const [currentHunter, setCurrentHunter] = useState(hunter);
    const [showConfirm, setShowConfirm] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [currentVisibilityStatus, setCurrentVisibilityStatus] = useState(Boolean(hunter?.invisible));
    const [isUpdating, setIsUpdating] = useState(false);
    const [currentPhotoUrl, setCurrentPhotoUrl] = useState(photoUrl || null);
    const [photoVersion, setPhotoVersion] = useState(0);

    useEffect(() => {
        setCurrentPhotoUrl(photoUrl || null);
    }, [photoUrl]);

    const handleProfileUpdated = (updatedPlayer, nextPhotoUrl, version) => {
        setCurrentHunter((prev) => ({ ...prev, ...updatedPlayer }));
        if (typeof updatedPlayer?.invisible === "boolean") {
            setCurrentVisibilityStatus(updatedPlayer.invisible);
        }
        if (nextPhotoUrl !== undefined) {
            setCurrentPhotoUrl(nextPhotoUrl);
        }
        setPhotoVersion(version ?? Date.now());
        onProfileUpdated?.(updatedPlayer, nextPhotoUrl, version);
    };

    const updateVisibilityStatus = async (status) => {
        if (!currentHunter?.app_uid) {
            return;
        }

        setIsUpdating(true);

        try {
            await updatePlayerVisibility(currentHunter.app_uid, status);
            setCurrentVisibilityStatus(status);
            setCurrentHunter((prev) => (prev ? { ...prev, invisible: status } : prev));
            setShowConfirm(false);
        } catch (err) {
            console.error(
                `%c[HunterProfileContent] Failed to update status:`,
                "color: #ef4444; font-weight: bold;",
                err
            );
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <>
            <Modal
                labelledBy="hunter-profile-title"
                onClose={() => {
                    onClose?.();
                }}
                backdropClassName="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                panelClassName="relative max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 py-5"
                handleClassName=""
            >
                <div className="mb-3.5 flex items-center gap-3.5 pr-8">
                    {!currentVisibilityStatus && currentPhotoUrl ? (
                        <Avatar
                            key={`hunter-avatar-visible-${photoVersion}`}
                            src={currentPhotoUrl}
                            name={currentHunter.character}
                            className="h-16 w-16 cursor-pointer rounded-2xl text-lg transition-opacity hover:opacity-90"
                        />
                    ) : (
                        <Avatar
                            key={`hunter-avatar-hidden-${photoVersion}`}
                            src={null}
                            name={currentHunter.name}
                            className="h-16 w-16 rounded-2xl text-lg"
                        />
                    )}

                    <div>
                        <Eyebrow>
                            {currentVisibilityStatus ? "Invisible" : currentHunter.series || "Active"}
                        </Eyebrow>
                        <h2
                            id="hunter-profile-title"
                            className="font-display text-[28px] leading-tight text-parchment"
                        >
                            {currentVisibilityStatus ? currentHunter.name : currentHunter.character}
                        </h2>
                    </div>
                </div>

                {currentHunter.description && (
                    <p className="mb-4 font-body text-[15px] italic leading-relaxed text-parchment/90">
                        &ldquo;{currentHunter.description}&rdquo;
                    </p>
                )}

                <dl className="divide-y divide-parchment/10 border-t border-parchment/10">
                    <DetailRow label="Hunter" value={currentHunter.name} />
                    <DetailRow
                        label="Code"
                        value={currentHunter?.code ? String(currentHunter.code).padStart(4, "0") : "----"}
                    />
                    <DetailRow label="Score" value={score} />
                    <DetailRow label="Contact" value={currentHunter.contact || "—"} />
                </dl>

                <div className="mt-10 mb-4 border-parchment/10 flex flex-wrap items-center justify-center gap-10">
                    <button
                        type="button"
                        onClick={() => setShowEditModal(true)}
                        className="btn-secondary px-4 py-2 text-sm"
                    >
                        Edit profile
                    </button>

                    {!currentVisibilityStatus ? (
                        <button
                            type="button"
                            className="btn-primary px-5 py-2.5 text-sm"
                            onClick={() => {
                                setShowConfirm(true);
                            }}
                        >
                            Go invisible
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="btn-primary px-5 py-2.5 text-sm"
                            onClick={() => {
                                setShowConfirm(true);
                            }}
                        >
                            Turn visible
                        </button>
                    )}
                </div>
            </Modal>

            {/* Visibility Confirmation Modal */}
            <ConfirmationModal
                isOpen={showConfirm}
                onClose={() => {
                    if (!isUpdating) setShowConfirm(false);
                }}
                onConfirm={() => updateVisibilityStatus(true)}
                title="Go invisible?"
                description="Are you sure you want to go invisible? It is currently not possible to return to visible mode."
                confirmLabel="Yes, I understand"
                cancelLabel="No, take me back!"
                isLoading={isUpdating}
                variant="danger"
            />

            {/* Edit Profile Modal */}
            {showEditModal && (
                <EditProfileModal
                    hunter={currentHunter}
                    photoUrl={photoUrl}
                    onClose={() => setShowEditModal(false)}
                    onPhotoDeleted={onPhotoDeleted}
                    onProfileUpdated={handleProfileUpdated}
                />
            )}
        </>
    );
}