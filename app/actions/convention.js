"use server"
import { supabase } from "@/lib/supabaseServer";
import { randomUUID } from "crypto";
import { removeCaptures } from "./target";
import { removePlayers } from "./player";
import { zonedDateTimeToUtcIso } from "@/lib/convertTime";

// Create convention data
export async function createConvention(formData) {
  // Console styling
  const reqId = Math.random().toString(36).substring(2, 9);
  const errorStyle = "color: #ef4444; font-weight: bold; background: #450a0a; padding: 2px 6px; border-radius: 4px;";

  // Required fields
  const name = formData.get("name");
  const venue = formData.get("venue");
  const rawStartDate = formData.get("start_date")?.toString() || "";
  const rawEndDate = formData.get("end_date")?.toString() || "";

  const start_date = zonedDateTimeToUtcIso(rawStartDate);
  const end_date = zonedDateTimeToUtcIso(rawEndDate);

  if (!start_date || !end_date) {
    throw new Error("Start and end dates are required.");
  }

  // Optional fields
  const theme = formData.get("theme");
  const address = formData.get("address");
  const stand_location = formData.get("stand_location");
  const logo = formData.get("logo");

  const conventionId = randomUUID();
  const logoPath = await createConventionLogo(conventionId, logo);

  const newRow = {
    id: conventionId,
    name: name?.toString().trim() || "",
    theme: theme?.toString().trim() || "",
    logo_url: logoPath,
    start_date,
    end_date,
    created_at: new Date().toISOString(),
    venue: venue?.toString().trim() || "",
    address: address?.toString().trim() || "",
    stand_location: stand_location?.toString().trim() || "",
  };

  const dbStartTime = performance.now();

  const { error } = await supabase.from("conventions").insert(newRow);
  const dbDuration = (performance.now() - dbStartTime).toFixed(2);

  if (error) {
    console.error(`%c[createConvention:${reqId}] DB Insert Failed (${dbDuration}ms):`, errorStyle, error);
    throw new Error("Could not create convention.");
  }
}

async function createConventionLogo(conventionId, logo) {
  if (!(logo instanceof File) || logo.size === 0) {
    return null;
  }

  const extension = logo.name.split(".").pop()?.toLowerCase() || "jpg";
  const logoPath = `${conventionId}.${extension}`;

  const arrayBuffer = await logo.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const { error: uploadError } = await supabase.storage
    .from("convention-logos")
    .upload(logoPath, buffer, {
      contentType: logo.type,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    console.error(
      `%c[createConventionLogo] Photo Upload Failed:`,
      uploadError
    );
    throw new Error("Could not upload photo.");
  }

  return logoPath;
}

// Update convention data
export async function updateConvention(conventionId, formData) {
  // Required fields
  const name = formData.get("name");
  const venue = formData.get("venue");
  const rawStartDate = formData.get("start_date")?.toString() || "";
  const rawEndDate = formData.get("end_date")?.toString() || "";

  const start_date = zonedDateTimeToUtcIso(rawStartDate);
  const end_date = zonedDateTimeToUtcIso(rawEndDate);

  // Optional fields
  const theme = formData.get("theme");
  const address = formData.get("address");
  const stand_location = formData.get("stand_location");
  const logo = formData.get("logo");

  const logoPath = await updateConventionLogo(conventionId, logo);

  const updates = {
    name: name?.toString().trim() || "",
    start_date,
    end_date,
    theme: theme?.toString().trim() || "",
    venue: venue?.toString().trim() || "",
    address: address?.toString().trim() || "",
    stand_location: stand_location?.toString().trim() || "",
    logo_url: logoPath,
  };

  const { error } = await supabase.from("conventions").update(updates).eq("id", conventionId);
  if (error) {
    console.error(`%c[updateConvention] DB Update Failed:`, error);
    throw new Error("Could not update convention.");
  }
}

export async function updateConventionLogo(conventionId, logo) {
  if (!conventionId) {
    throw new Error("Convention ID is required.");
  }

  if (!(logo instanceof File) || logo.size === 0) {
    return null;
  }

  // 1. Check if a logo path already exists for this convention ID
  const existingConvention = await loadConvention(conventionId);
  if (!existingConvention) {
    throw new Error(`Convention not found: ${conventionId}`);
  }

  // 2. Delete the existing logo first if one exists
  if (existingConvention.logo_url) {
    const deleteError = await removeConventionLogo(conventionId);
    if (deleteError) {
      throw new Error("Could not delete existing convention logo.");
    }
  }

  // 3. Upload the new logo
  const newLogoPath = await createConventionLogo(conventionId, logo);

  // 4. Update logo_url in the database
  const { error: updateError } = await supabase
    .from("conventions")
    .update({ logo_url: newLogoPath })
    .eq("id", conventionId);

  if (updateError) {
    console.error(`%c[updateConventionLogo] DB Update Failed:`, updateError);
    throw new Error("Could not update convention logo_url.");
  }

  return newLogoPath;
}

// Remove convention data
export async function removeConventionLogo(conventionId) {
  const convention = await loadConvention(conventionId);
  if (!convention || !convention.logo_url) return;

  const { error } = await supabase.storage
    .from("convention-logos")
    .remove([convention.logo_url]);

  await removeConventionLogoPath(conventionId);

  if (error) {
    console.error("Failed to delete convention logo from storage:", error.message);
  }
  return error;
}

export async function removeConvention(conventionId) {
  // 0. Remove convention logo from storage first
  await removeConventionLogo(conventionId);

  // 1. Delete related captures first (foreign key dependency)
  const capturesError = await removeCaptures(conventionId);
  if (capturesError) {
    console.error("Failed to delete related captures:", capturesError.message || capturesError);
    return capturesError;
  }

  // 2. Delete related players next (which also clears player photos)
  const playersError = await removePlayers(conventionId);
  if (playersError) {
    console.error("Failed to delete related players:", playersError.message || playersError);
    return playersError;
  }

  // 3. Finally, delete the convention itself from the database
  const { error } = await supabase
    .from("conventions")
    .delete()
    .eq("id", conventionId);

  if (error) {
    console.error("Failed to delete convention:", error.message);
  }
  return error;
}

export async function removeConventionLogoPath(conventionId) {
  const { data, error } = await supabase
    .from("conventions")
    .update({ logo_url: null })
    .eq("id", conventionId)
    .select();

  if (error) throw new Error(error.message);
  return data;
}

// Load convention data
export async function loadConventions() {

  const { data, error } = await supabase
    .from("conventions")
    .select("id, name, start_date, end_date")
    .order("start_date", { ascending: true });
  return data;
}

export async function getCurrentConvention() {
  const now = new Date().toISOString();

  const { data: convention, error } = await supabase
    .from("conventions")
    .select("*")
    .order("start_date", { ascending: true })
    .gt("end_date", now)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("❌ [getCurrentConvention] Error fetching current convention:", error);
    return null;
  }

  return convention;
}

export async function loadConvention(conventionId) {
  if (!conventionId) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from("conventions")
      .select("*")
      .eq("id", conventionId);

    if (error) {
      console.error("❌ [loadConvention] Supabase Query Error:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return null;
    }

    if (!data || data.length === 0) {
      return null;
    }

    return data[0];
  } catch (err) {
    console.error("❌ [loadConvention] Unexpected error during execution:", err);
    return null;
  }
}