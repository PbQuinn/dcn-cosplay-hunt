"use server";

import { randomUUID } from "crypto";
import { supabase } from "@/lib/supabaseServer";
import { requestFreshTargetAssignment } from "./target";
import { landPlayer } from "../components/util/landPlayer";
import { generateSeededRecoveryCode } from "@/lib/seededGeneration";
import { approvalStatuses } from "@/lib/constants";

// Save player data
export async function createPlayer(conventionId, formData) {
    const reqId = Math.random().toString(36).substring(2, 9);
    const errorStyle = "color: #ef4444; font-weight: bold; background: #450a0a; padding: 2px 6px; border-radius: 4px;";

    const name = formData.get("name");
    const contact = formData.get("contact");
    const description = formData.get("description");
    const invisible = formData.get("invisible") === "true";
    const character = formData.get("character");
    const series = formData.get("series");
    const photo = formData.get("photo");

    // Validation
    if (!name) {
        console.error(`%c[createPlayer:${reqId}] Validation Failed: 'name' is missing`, errorStyle);
        throw new Error("Please fill in all required fields.");
    }
    if (!!name && name === null) {
        console.error(`%c[createPlayer:${reqId}] Validation Failed: 'name' is explicit null string`, errorStyle);
        throw new Error("The entered name cannot be processed, please change it");
    }
    if (!!contact && contact === null) {
        console.error(`%c[createPlayer:${reqId}] Validation Failed: 'contact' is explicit null string`, errorStyle);
        throw new Error("The entered contact cannot be processed, please change it, or leave it blank");
    }
    if (!!description && description === null) {
        console.error(`%c[createPlayer:${reqId}] Validation Failed: 'description' is explicit null string`, errorStyle);
        throw new Error("The entered description be processed, please change it, or leave it blank");
    }
    if (!invisible && (!(photo instanceof File) || !(character) && !(series))) {
        console.error(`%c[createPlayer:${reqId}] Validation Failed: Visible player missing photo or character/series`, errorStyle, {
            isPhotoFile: photo instanceof File,
            character,
            series
        });
        throw new Error("Please fill in all required fields.");
    }
    if (!invisible && character === null) {
        console.error(`%c[createPlayer:${reqId}] Validation Failed: 'character' is explicit null string`, errorStyle);
        throw new Error("The entered character name cannot be processed, please change it");
    }
    if (!invisible && series === null) {
        console.error(`%c[createPlayer:${reqId}] Validation Failed: 'series' is explicit null string`, errorStyle);
        throw new Error("The entered series name cannot be processed, please change it");
    }

    // Generate player appUid
    const appUid = randomUUID();

    // Generate unique 10-digit recovery code seeded from appUid
    const recoveryCode = generateSeededRecoveryCode(appUid);

    let photoPath = null;

    // Upload photo
    if (!invisible && photo instanceof File) {
        const uploadStartTime = performance.now();

        const extension = photo.name.split(".").pop()?.toLowerCase() || "jpg";
        photoPath = `${appUid}.${extension}`;

        const arrayBuffer = await photo.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        const { error: uploadError } = await supabase.storage
            .from("hunter-photos")
            .upload(photoPath, buffer, {
                contentType: photo.type,
                cacheControl: "3600",
                upsert: false,
            });

        const uploadDuration = (performance.now() - uploadStartTime).toFixed(2);

        if (uploadError) {
            console.error(`%c[createPlayer:${reqId}] Photo Upload Failed (${uploadDuration}ms):`, errorStyle, uploadError);
            throw new Error("Could not upload photo.");
        }
    }

    const newRow = {
        convention_id: conventionId,
        app_uid: appUid,
        code: String(Math.ceil(Math.random() * 9999)).padStart(4, "0"),
        targets: "",
        created_at: new Date().toISOString(),
        name: name.toString().trim() || "",
        contact: contact?.toString().trim() || "",
        character: character?.toString().trim() || "",
        series: series?.toString().trim() || "",
        description: description?.toString().trim() || "",
        invisible,
        image_url: photoPath,
        recovery_code: recoveryCode,
    };

    const dbStartTime = performance.now();

    const { error } = await supabase.from("players").insert(newRow);
    const dbDuration = (performance.now() - dbStartTime).toFixed(2);

    if (error) {
        console.error(`%c[createPlayer:${reqId}] DB Insert Failed (${dbDuration}ms):`, errorStyle, error);

        if (photoPath) {
            const { error: removeError } = await supabase.storage
                .from("hunter-photos")
                .remove([photoPath]);

            if (removeError) console.error(`%c[createPlayer:${reqId}] Rollback failed:`, errorStyle, removeError);
        }
        throw new Error("Could not create your player.");
    }

    // Initial target assignment
    const freshAssignmentResult = await requestFreshTargetAssignment(conventionId, appUid);

    const assignedTargets = Array.isArray(freshAssignmentResult)
        ? freshAssignmentResult
        : freshAssignmentResult?.targets || freshAssignmentResult?.data || [];

    // Perform landing operations on new player
    await landPlayer(conventionId, appUid)
}

// Update player data
export async function updatePlayerLastRefresh(playerUid, status) {
    const { data, error } = await supabase
        .from("players")
        .update({ last_refresh: status })
        .eq("app_uid", playerUid)
        .select();

    if (error) {
        console.error("%c[DB] Supabase update failed:", "color: #ef4444; font-weight: bold;", error);
        throw new Error(error.message);
    }

    return data;
}

export async function updatePlayerApproval(playerUid, status) {
    const { data, error } = await supabase
        .from("players")
        .update({ approved: status })
        .eq("id", playerUid)
        .select();

    if (error) throw new Error(error.message);
    return data;
}

export async function updatePlayerVisibility(playerUid, status) {
    try {
        const { data, error } = await supabase
            .from("players")
            .update({ invisible: status })
            .eq("app_uid", playerUid)
            .select();

        if (error) {
            console.error(`❌ [updatePlayerVisibility] DB update failed:`, {
                code: error.code,
                message: error.message,
                details: error.details,
                hint: error.hint,
            });
            throw new Error(error.message);
        }

        return data;
    } finally {
    }
}

// Remove player data
export async function removePlayerPhotoFromPath(imagePath) {
    try {
        if (!imagePath) {
            return { data: null, storageError: null };
        }

        await deletePhotoFromStorage(imagePath);
        const { data, error: updateError } = supabase
            .from("players")
            .update({ image_url: null })
            .eq("image_url", imagePath)
            .select();

        if (updateError) {
            console.error(`❌ [removePlayerPhotoFromPath:] DB update failed:`, {
                code: updateError.code,
                message: updateError.message,
                details: updateError.details,
                hint: updateError.hint,
            });
            throw new Error(updateError.message);
        }

        return { data, storageError };
    } catch (err) {
        console.error(`❌ [removePlayerPhotoFromPath:] Unhandled error:`, err);
        throw err;
    }
}

export async function removePlayerPhotoFromUid(playerUid) {
    try {
        // 1. Load player record
        const loadResult = await loadPlayerFromUid(playerUid);
        const { player, fetchError } = loadResult || {};

        if (fetchError) {
            console.error(`❌ [removePlayerPhotoFromUid] Fetch error:`, fetchError);
            throw new Error(fetchError.message);
        }

        const imagePath = player?.image_url;

        // 2. Delete file from Supabase Storage
        const storageError = await deletePhotoFromStorage(imagePath);

        // 3. Clear image_url in Supabase DB
        const { data, error: updateError } = await supabase
            .from("players")
            .update({ image_url: null })
            .eq("app_uid", playerUid)
            .select()
            .single();

        if (updateError) {
            console.error(`❌ [removePlayerPhotoFromUid] DB update failed:`, {
                code: updateError.code,
                message: updateError.message,
                details: updateError.details,
                hint: updateError.hint,
            });
            throw new Error(updateError.message);
        }

        return { data, storageError };
    } catch (err) {
        console.error(`❌ [removePlayerPhotoFromUid] Unhandled error:`, err);
        throw err;
    }
}

async function deletePhotoFromStorage(imagePath) {
    try {
        if (!imagePath) {
            return null;
        }

        const { data, error } = await supabase.storage
            .from("hunter-photos")
            .remove([imagePath]);

        if (error) {
            console.error(`❌ [deletePhotoFromStorage] Failed to delete photo from storage:`, error.message);
            return error;
        }

        return null;
    } finally {
    }
}

export async function removePlayers(conventionId) {
    try {
        // 1. loadPlayers returns an array directly
        const players = await loadPlayers(conventionId);

        if (Array.isArray(players) && players.length > 0) {
            const photoPromises = players
                .map((p) => p.image_url)
                .filter(Boolean)
                .map((photoPath) => removePlayerPhotoFromPath(photoPath));

            await Promise.all(photoPromises);
        }

        // 2. Delete player rows from database
        const { error: deleteError } = await supabase
            .from("players")
            .delete()
            .eq("convention_id", conventionId);

        if (deleteError) {
            console.error("Failed to delete players:", deleteError.message);
        }

        return deleteError;
    } catch (err) {
        console.error("Error occurred in removePlayers:", err);
        return err;
    }
}

// Load player data
export async function loadPlayers(conventionId) {
    const { data: players, error } = await supabase
        .from("players")
        .select("*")
        .eq("convention_id", conventionId);

    if (error) {
        console.error("Supabase Query Error:", error);
    }

    return players;
}

export async function loadPlayerFromUid(playerUid) {
    if (!playerUid) {
        return null;
    }

    const { data: player, error } = await supabase
        .from("players")
        .select("*")
        .eq("app_uid", playerUid);

    if (error) {
        console.error("❌ [loadPlayerFromUid] Supabase Query Error:", {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
        });
        return null;
    }

    return player?.[0] || null;
}

// Load player UID from recovery code
export async function loadPlayerFromRecovery(recoveryCode) {
    const { data: player, error } = await supabase
        .from("players")
        .select("app_uid")
        .eq("recovery_code", recoveryCode)
        .single();

    if (error || !player?.app_uid) {
        console.error("Supabase Query Error:", error);
        throw new Error("Invalid recovery code.");
    }

    return player.app_uid;
}

export async function loadPlayerFromPhoto(photoPath) {
    const { data: player, error } = await supabase
        .from("players")
        .select("app_uid")
        .eq("image_url", photoPath)
        .single();

    if (error) {
        console.error("Supabase Query Error:", error);
    }

    return player.app_uid;
}

export async function loadPlayerLists(conventionId) {
    return await Promise.all([
        supabase.from("players").select("*").eq("convention_id", conventionId).eq("approved", approvalStatuses.PENDING).order("created_at", { ascending: false }),
        supabase.from("players").select("*").eq("convention_id", conventionId).order("invisible", { ascending: true }).order("created_at", { ascending: false }),
        supabase.from("players").select("*").eq("convention_id", conventionId).eq("approved", approvalStatuses.APPROVED).order("score", { ascending: false }),
    ]);
}