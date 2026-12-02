"use client";

import { useState } from "react";
import { Modal } from "@/lib/modals/Modal";
import ConfirmationModal from "@/lib/modals/ConfirmationModal";
import { updatePlayerVisibility, removePlayerPhotoFromUid } from "@/app/actions/player";

// ---------------------------------------------------------------------------
// Full-size photo preview modal with built-in delete confirmation modal
// ---------------------------------------------------------------------------
export function PhotoModal({
    open = true,
    hunterUid,
    photoUrl,
    characterName,
    onClose,
    onPhotoDeleted,
}) {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [isDeletingPhoto, setIsDeletingPhoto] = useState(false);

    const handleDeletePhoto = async () => {
        if (!hunterUid) {
            return;
        }

        setIsDeletingPhoto(true);

        try {
            await removePlayerPhotoFromUid(hunterUid);
            await updatePlayerVisibility(hunterUid, true);

            if (onPhotoDeleted) {
                await onPhotoDeleted();
            }

            setShowDeleteConfirm(false);
            onClose?.();
        } catch (err) {
            console.error(
                `%c[PhotoModal] Failed to delete photo:`,
                "color: #ef4444; font-weight: bold;",
                err
            );
        } finally {
            setIsDeletingPhoto(false);
        }
    };

    const headingText = characterName ? `${characterName} photo` : "Character photo";

    return (
        <>
            {open && photoUrl && (
                <Modal
                    labelledBy="photo-modal-title"
                    onClose={() => {
                        onClose?.();
                    }}
                    backdropClassName="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                    panelClassName="relative max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 py-5"
                    handleClassName=""
                >
                    <h2 id="photo-modal-title" className="sr-only">
                        {headingText}
                    </h2>

                    <div className="flex max-h-[70vh] w-full items-center justify-center overflow-hidden rounded-xl">
                        <img
                            src={photoUrl}
                            alt={characterName || "Player photo"}
                            className="max-h-[70vh] w-auto max-w-full object-contain rounded-xl"
                        />
                    </div>

                    <div className="mt-4 flex w-full justify-end">
                        <button
                            type="button"
                            onClick={() => {
                                setShowDeleteConfirm(true);
                            }}
                            className="rounded-xl bg-red-600/80 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600"
                        >
                            Delete my photo
                        </button>
                    </div>
                </Modal>
            )}

            {/* Rendered after PhotoModal so it layers on top when opened */}
            <ConfirmationModal
                isOpen={showDeleteConfirm}
                onClose={() => {
                    if (!isDeletingPhoto) setShowDeleteConfirm(false);
                }}
                onConfirm={handleDeletePhoto}
                title="Delete your photo?"
                description="Are you sure you want to delete your photo? It is currently not possible to reupload a photo, so you will be put in invisible mode."
                confirmLabel="Yes, delete it"
                cancelLabel="No, keep photo"
                isLoading={isDeletingPhoto}
                variant="danger"
            />
        </>
    );
}