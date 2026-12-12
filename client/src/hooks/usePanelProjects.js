import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const readError = async (response, fallback) => {
  try {
    const data = await response.json();
    return data.error || fallback;
  } catch {
    return fallback;
  }
};

const usePanelProjects = (onLogout) => {
  const { t } = useTranslation();
  const [projects, setProjects] = useState([]);
  const [editedProjects, setEditedProjects] = useState({});
  const [openPreviews, setOpenPreviews] = useState({});
  const [previewVersions, setPreviewVersions] = useState({});
  const [saving, setSaving] = useState("");
  const [notice, setNotice] = useState(null);

  const fetchProjects = useCallback(async () => {
    try {
      const response = await fetch("/api/panel", {
        credentials: "include",
      });

      if (response.status === 401) return { unauthorized: true };
      if (!response.ok) return { error: true };

      return { projects: await response.json() };
    } catch {
      return { error: true };
    }
  }, []);

  const applyProjects = useCallback(
    (result) => {
      if (result.unauthorized) {
        onLogout();
      } else if (result.error) {
        setNotice({ type: "error", text: t("panel.loadError") });
      } else {
        setProjects(result.projects);
      }
    },
    [onLogout, t],
  );

  useEffect(() => {
    // Initial synchronization with the administration API.
    let cancelled = false;
    fetchProjects().then((result) => {
      if (!cancelled) applyProjects(result);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchProjects, applyProjects]);

  const refreshProjects = async () => applyProjects(await fetchProjects());

  const changeProject = (fileName, field, value) => {
    setEditedProjects((previous) => ({
      ...previous,
      [fileName]: { ...previous[fileName], [field]: value },
    }));
  };

  const changeProjectFile = (fileName, field, file) => {
    if (!file) return;

    setEditedProjects((previous) => {
      const current = previous[fileName] || {};
      if (field === "image" && current.imagePreview) {
        URL.revokeObjectURL(current.imagePreview);
      }

      return {
        ...previous,
        [fileName]: {
          ...current,
          [field]: file,
          ...(field === "image"
            ? { imagePreview: URL.createObjectURL(file) }
            : {}),
        },
      };
    });
  };

  const saveProject = async (project) => {
    const updated = editedProjects[project.fileName];
    if (!updated) return;

    const formData = new FormData();
    formData.append("originalFileName", project.fileName);
    formData.append("name", updated.name ?? project.name);
    formData.append(
      "descriptionFr",
      updated.descriptionFr ?? project.descriptionFr ?? "",
    );
    formData.append(
      "descriptionEn",
      updated.descriptionEn ?? project.descriptionEn ?? "",
    );
    formData.append(
      "contributors",
      JSON.stringify(updated.contributors ?? project.contributors ?? []),
    );
    formData.append(
      "stack",
      JSON.stringify(updated.stack ?? project.stack ?? []),
    );
    formData.append(
      "published",
      (updated.published ?? project.published) ? "1" : "0",
    );
    formData.append("type", updated.type ?? project.type ?? "");
    if (updated.image) formData.append("image", updated.image);
    if (updated.zip) formData.append("zip", updated.zip);

    setSaving(project.fileName);
    setNotice(null);

    try {
      const response = await fetch("/api/panel/modify", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) {
        throw new Error(await readError(response, t("panel.modifyError")));
      }

      if (updated.imagePreview) {
        URL.revokeObjectURL(updated.imagePreview);
      }
      setEditedProjects((previous) => {
        const nextProjects = { ...previous };
        delete nextProjects[project.fileName];
        return nextProjects;
      });
      setPreviewVersions((previous) => ({
        ...previous,
        [project.fileName]: Date.now(),
      }));
      setNotice({
        type: "success",
        text: t("panel.updated", { name: project.name }),
      });
      await refreshProjects();
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setSaving("");
    }
  };

  const deleteProject = async (project) => {
    if (!window.confirm(t("panel.deleteConfirm", { name: project.name }))) {
      return;
    }

    try {
      const response = await fetch("/api/panel/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: project.fileName }),
        credentials: "include",
      });
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) {
        throw new Error(await readError(response, t("panel.deleteError")));
      }

      setNotice({
        type: "success",
        text: t("panel.deleted", { name: project.name }),
      });
      await refreshProjects();
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    }
  };

  const addProject = async (formData) => {
    setSaving("new");
    setNotice(null);

    try {
      const response = await fetch("/api/panel/add", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (response.status === 401) {
        onLogout();
        return false;
      }
      if (!response.ok) {
        throw new Error(await readError(response, t("panel.addError")));
      }

      setNotice({
        type: "success",
        text: t("panel.added"),
      });
      await refreshProjects();
      return true;
    } catch (error) {
      setNotice({ type: "error", text: error.message });
      return false;
    } finally {
      setSaving("");
    }
  };

  const togglePreview = (fileName) => {
    setOpenPreviews((previous) => ({
      ...previous,
      [fileName]: !previous[fileName],
    }));
  };

  return {
    projects,
    editedProjects,
    openPreviews,
    previewVersions,
    saving,
    notice,
    addProject,
    changeProject,
    changeProjectFile,
    deleteProject,
    dismissNotice: () => setNotice(null),
    saveProject,
    togglePreview,
  };
};

export default usePanelProjects;
