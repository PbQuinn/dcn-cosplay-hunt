"use client";

import { useEffect, useState } from "react";
import { Eyebrow } from "../ui/Eyebrow";
import Avatar from "../ui/Avatar";
import { Modal } from "@/lib/modals/Modal";
import { updatePlayerVisibility } from "@/app/actions/player";
import { DetailRow } from "../ui/DetailedRow";
import ConfirmationModal from "@/lib/modals/ConfirmationModal";
import { EditProfileModal } from "./EditProfileModal";
import { approvalStatuses } from "@/lib/constants";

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
    const [editModalConfig, setEditModalConfig] = useState({
        open: false,
        message: "",
        uncheckInvisible: false,
    });

    useEffect(() => {
        setCurrentHunter(hunter);
        setCurrentVisibilityStatus(Boolean(hunter?.invisible));
    }, [hunter]);

    useEffect(() => {
        setCurrentPhotoUrl(photoUrl || null);
        setPhotoVersion((prev) => prev + 1);
    }, [photoUrl]);

    const handleProfileUpdated = (updatedPlayer, nextPhotoUrl, version) => {
        const mergedHunter = {
            ...currentHunter,
            ...updatedPlayer,
            approved: updatedPlayer?.approved ?? approvalStatuses.PENDING,
            invisible:
                typeof updatedPlayer?.invisible === "boolean"
                    ? updatedPlayer.invisible
                    : currentVisibilityStatus,
        };

        setCurrentHunter(mergedHunter);
        setCurrentVisibilityStatus(Boolean(mergedHunter.invisible));

        if (nextPhotoUrl !== undefined) {
            setCurrentPhotoUrl(nextPhotoUrl);
        }

        setPhotoVersion(version ?? Date.now());
        onProfileUpdated?.(mergedHunter, nextPhotoUrl, version);
    };

    const handlePhotoDeletedInternal = async () => {
        setCurrentPhotoUrl(null);
        setCurrentVisibilityStatus(true);
        setCurrentHunter((prev) => (prev ? { ...prev, invisible: true, image_url: null } : prev));
        setPhotoVersion((prev) => prev + 1);

        if (onPhotoDeleted) {
            await onPhotoDeleted();
        }
    };

    const updateVisibilityStatus = async (status) => {
        if (!currentHunter?.app_uid) {
            return;
        }

        setIsUpdating(true);

        try {
            await updatePlayerVisibility(currentHunter.app_uid, status);
            const updatedHunter = { ...currentHunter, invisible: status };
            setCurrentVisibilityStatus(status);
            setCurrentHunter(updatedHunter);
            setShowConfirm(false);
            onProfileUpdated?.(updatedHunter, currentPhotoUrl, Date.now());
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

    const hasRequiredVisibleFields = Boolean(
        (currentHunter?.image_url || currentPhotoUrl) &&
        currentHunter?.character?.trim() &&
        currentHunter?.series?.trim()
    );

    const handleTurnVisibleClick = () => {
        if (!hasRequiredVisibleFields) {
            setEditModalConfig({
                open: true,
                message: "Fill in the required fields to make your profile visible",
                uncheckInvisible: true,
            });
            return;
        }

        setShowConfirm(true);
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
                            name={currentHunter?.character}
                            className="h-16 w-16 rounded-2xl text-lg"
                        />
                    ) : (
                        <Avatar
                            key={`hunter-avatar-hidden-${photoVersion}`}
                            src={null}
                            name={currentHunter?.name}
                            className="h-16 w-16 rounded-2xl text-lg"
                        />
                    )}

                    <div>
                        <Eyebrow>
                            {currentVisibilityStatus ? "Invisible" : currentHunter?.series || "Active"}
                        </Eyebrow>
                        <h2
                            id="hunter-profile-title"
                            className="font-display text-[28px] leading-tight text-parchment"
                        >
                            {currentVisibilityStatus ? currentHunter?.name : currentHunter?.character}
                        </h2>
                    </div>
                </div>

                {currentHunter?.description && (
                    <p className="mb-4 font-body text-[15px] italic leading-relaxed text-parchment/90">
                        &ldquo;{currentHunter.description}&rdquo;
                    </p>
                )}

                <dl className="divide-y divide-parchment/10 border-t border-parchment/10">
                    <DetailRow label="Hunter" value={currentHunter?.name} />
                    <DetailRow
                        label="Code"
                        value={currentHunter?.code ? String(currentHunter.code).padStart(4, "0") : "----"}
                    />
                    <DetailRow label="Score" value={score} />
                    <DetailRow label="Contact" value={currentHunter?.contact || "—"} />
                </dl>

                <div className="mt-10 mb-4 flex flex-wrap items-center justify-center gap-10 border-parchment/10">
                    <button
                        type="button"
                        onClick={() =>
                            setEditModalConfig({
                                open: true,
                                message: "",
                                uncheckInvisible: false,
                            })
                        }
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
                            onClick={handleTurnVisibleClick}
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
                onConfirm={() => updateVisibilityStatus(!currentVisibilityStatus)}
                title={currentVisibilityStatus ? "Turn visible?" : "Go invisible?"}
                description={
                    currentVisibilityStatus
                        ? "Are you sure you want to become visible again?"
                        : "Are you sure you want to go invisible? It is currently not possible to return to visible mode."
                }
                confirmLabel="Yes, I understand"
                cancelLabel="No, take me back!"
                isLoading={isUpdating}
                variant={currentVisibilityStatus ? "primary" : "danger"}
            />

            {/* Edit Profile Modal */}
            {editModalConfig.open && (
                <EditProfileModal
                    hunter={currentHunter}
                    photoUrl={currentPhotoUrl}
                    noticeMessage={editModalConfig.message}
                    forceVisible={editModalConfig.uncheckInvisible}
                    onClose={() =>
                        setEditModalConfig({
                            open: false,
                            message: "",
                            uncheckInvisible: false,
                        })
                    }
                    onPhotoDeleted={handlePhotoDeletedInternal}
                    onProfileUpdated={handleProfileUpdated}
                />
            )}
        </>
    );
}