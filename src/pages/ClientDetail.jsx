import React, { useEffect, useState } from "react";
import { formatDateTime } from "../utils/tz";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { createClient, updateClient, uploadClientImage, deleteClientImage, getClientById, getClientAttributes } from "../services/clientService";
import { getContacts } from "../services/contactService";
import { getServices } from "../services/serviceService";
import { getFollowups, deleteFollowup, getFollowupAttributes } from "../services/followupService";
import { useAuth } from "../context/AuthContext";
import Swal from "sweetalert2";

// UI Components
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { Checkbox } from "../components/ui/checkbox";
import { Textarea } from "../components/ui/textarea";
import { ArrowLeft, Plus } from "lucide-react";
import { DateInput } from "../components/ui/date-input";
import { DynamicAttributeField } from "../components/attributes/DynamicAttributeField";
import { coerceAttributeValue, emptyValueFor, normalizeOptions } from "../utils/attributeTypes";
import { FollowupModal } from "../components/followups/FollowupModal";
import { Table } from "../components/Table";
import { todayISO } from "@/utils/tz";

export const ClientDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const isNew = id === 'new';

    const [attributes, setAttributes] = useState([]);
    const [name, setName] = useState("");
    const [dynamicData, setDynamicData] = useState({});

    // UI state
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(!isNew);
    const [error, setError] = useState(null);

    // File upload state
    const [uploading, setUploading] = useState(false);
    const [images, setImages] = useState([]);
    const [selectedFile, setSelectedFile] = useState(null);

    // Task & Note state
    const [tasks, setTasks] = useState([]);
    const [newTaskDate, setNewTaskDate] = useState(todayISO());
    const [newTaskDesc, setNewTaskDesc] = useState("");
    const [newTaskCompleted, setNewTaskCompleted] = useState(false);
    const [notes, setNotes] = useState([]);
    const [newNote, setNewNote] = useState("");

    // Sub-tabs of an existing client. The tab lives in the URL so coming back
    // from a contact/service page lands on the same tab.
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get("tab") || "contacts";
    const setActiveTab = (tab) => setSearchParams({ tab }, { replace: true });
    const [contacts, setContacts] = useState([]);
    const [services, setServices] = useState([]);
    const [relatedLoading, setRelatedLoading] = useState(true);

    useEffect(() => {
        if (isNew) return;
        let cancelled = false;
        setRelatedLoading(true);
        Promise.all([
            getContacts({ client: id }).catch(() => []),
            getServices({ client: id }).catch(() => []),
        ]).then(([contactsData, servicesData]) => {
            if (cancelled) return;
            setContacts(contactsData || []);
            setServices(servicesData || []);
            setRelatedLoading(false);
        });
        return () => { cancelled = true; };
    }, [id, isNew]);

    // Follow-ups: aggregates every service's follow-ups, tagged with their source service
    const [followups, setFollowups] = useState([]);
    const [followupAttributes, setFollowupAttributes] = useState([]);
    const [followupsLoading, setFollowupsLoading] = useState(!isNew);
    const [followupModalOpen, setFollowupModalOpen] = useState(false);
    const [followupToEdit, setFollowupToEdit] = useState(null);
    const [followupServiceId, setFollowupServiceId] = useState(null);

    const fetchClientFollowups = async () => {
        if (isNew) return;
        setFollowupsLoading(true);
        try {
            const attrs = await getFollowupAttributes().catch(() => []);
            setFollowupAttributes(attrs || []);
            const perService = await Promise.all(
                services.map(async (svc) => {
                    const items = await getFollowups(svc.id).catch(() => []);
                    return (items || []).map((item) => ({
                        ...item,
                        service_id: svc.id,
                        service_name: svc.name,
                        follow_up_date: item.follow_up_date ? item.follow_up_date.split("T")[0] : "",
                        ...(item.attributes || {}),
                    }));
                })
            );
            setFollowups(perService.flat().sort((a, b) => (b.follow_up_date || "").localeCompare(a.follow_up_date || "")));
        } catch (err) {
            console.error("Error fetching follow-ups", err);
        } finally {
            setFollowupsLoading(false);
        }
    };

    useEffect(() => {
        if (isNew || relatedLoading) return;
        fetchClientFollowups();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [services, relatedLoading, isNew]);

    const followupColumns = [
        { key: "follow_up_date", label: "Date" },
        { key: "service_name", label: "Service" },
        { key: "comment", label: "Comment" },
        ...followupAttributes.map((attr) => ({ key: attr.name, label: attr.label })),
    ];

    const handleAddFollowup = async () => {
        if (services.length === 0) {
            Swal.fire("No services", "Add a service to this client before creating a follow-up.", "info");
            return;
        }
        let serviceId = services[0].id;
        if (services.length > 1) {
            const { value, isConfirmed } = await Swal.fire({
                title: "Which service?",
                input: "select",
                inputOptions: Object.fromEntries(services.map((s) => [s.id, s.name])),
                inputPlaceholder: "Select a service",
                showCancelButton: true,
                confirmButtonText: "Continue",
                inputValidator: (v) => (v ? null : "Please select a service"),
            });
            if (!isConfirmed) return;
            serviceId = value;
        }
        setFollowupToEdit(null);
        setFollowupServiceId(serviceId);
        setFollowupModalOpen(true);
    };

    const handleEditFollowup = (followup) => {
        setFollowupToEdit(followup);
        setFollowupServiceId(followup.service_id);
        setFollowupModalOpen(true);
    };

    const handleDeleteFollowup = async (followup) => {
        const result = await Swal.fire({
            title: "Are you sure?",
            text: "You won't be able to revert this!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Yes, delete it!",
        });
        if (!result.isConfirmed) return;
        try {
            await deleteFollowup(followup.service_id, followup.id);
            fetchClientFollowups();
        } catch (err) {
            console.error("Error deleting follow-up", err);
            Swal.fire("Error!", "There was an error deleting the follow-up.", "error");
        }
    };

    useEffect(() => {
        const init = async () => {
            setFetching(true);
            try {
                await fetchAttributes();

                if (!isNew) {
                    await fetchClientData(id);
                } else {
                    setName("");
                    setDynamicData({});
                }
            } catch (err) {
                console.error("Initialization error", err);
                setError("Failed to load page data.");
            } finally {
                setFetching(false);
            }
        };
        init();
    }, [id, isNew]);

    const fetchAttributes = async () => {
        try {
            const data = await getClientAttributes();
            // Process options
            const processedData = data.map(attr => {
                const options = normalizeOptions(attr.options || attr.list_values);
                return { ...attr, options };
            });
            setAttributes(processedData);

            // Init default dynamic data
            const initialDynamic = {};
            processedData.forEach(attr => {
                initialDynamic[attr.name] = emptyValueFor(attr);
            });
            setDynamicData(initialDynamic);

        } catch (err) {
            console.error("Error fetching attributes", err);
            // Non-critical if attribute fetching fails, but good to know
        }
    };

    const fetchClientData = async (clientId) => {
        try {
            const data = await getClientById(clientId);
            populateForm(data);
        } catch (err) {
            console.error("Error fetching client", err);
            setError("Failed to load client details.");
        }
    };

    const populateForm = (data) => {
        setName(data.name || "");

        setDynamicData(prev => {
            const updated = { ...prev };
            // Flatten or use direct access
            // Assuming we have attributes list loaded to iterate keys, OR we iterate data keys
            // Ideally we iterate known attributes
            Object.keys(updated).forEach(key => {
                // Check root, then attributes object
                let val = data[key] !== undefined ? data[key] : (data.attributes?.[key]);
                if (val === undefined || val === null) {
                    // Check attribute type if available in attributes state
                    const attrDef = attributes.find(a => a.name === key);
                    val = (attrDef && attrDef.type === 'boolean') ? false : "";
                }
                updated[key] = val;
            });
            return updated;
        });

        setImages(data.list_of_images || []);
        setTasks(data.list_of_tasks || []);
        setNotes(data.list_of_notes || []);
    };

    const handleDynamicChange = (name, value) => {
        setDynamicData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // --- File Management ---
    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!selectedFile || isNew) return;
        setUploading(true);
        try {
            const res = await uploadClientImage(id, selectedFile);
            setImages(res.list_of_images || []);
            setSelectedFile(null);
            const fileInput = document.getElementById("file-upload");
            if (fileInput) fileInput.value = "";
        } catch (err) {
            setError(`Failed to upload image. ${err.message}`);
        } finally {
            setUploading(false);
        }
    };

    const handleDeleteImage = async (path) => {
        if (isNew) return;
        try {
            const res = await deleteClientImage(id, path);
            setImages(res.list_of_images || []);
        } catch (err) {
            setError(`Failed to delete image. ${err.message}`);
        }
    };

    // --- Task Management ---
    const addTask = async () => {
        if (!newTaskDesc.trim()) return;
        const newTask = {
            date: newTaskDate,
            task: newTaskDesc,
            completed: newTaskCompleted
        };
        const updatedTasks = [...tasks, newTask];
        setTasks(updatedTasks);
        setNewTaskDesc("");
        setNewTaskCompleted(false);

        if (!isNew) {
            try {
                await updateClient(id, { list_of_tasks: updatedTasks });
            } catch (err) {
                console.error("Error saving task", err);
                setError("Tick.");
            }
        }
    };

    const removeTask = async (index) => {
        const newTasks = tasks.filter((_, i) => i !== index);
        setTasks(newTasks);
        if (!isNew) {
            await updateClient(id, { list_of_tasks: newTasks });
        }
    };

    const toggleTask = async (index) => {
        const newTasks = [...tasks];
        newTasks[index].completed = !newTasks[index].completed;
        setTasks(newTasks);
        if (!isNew) {
            await updateClient(id, { list_of_tasks: newTasks });
        }
    };

    // --- Note Management ---
    const addNote = async () => {
        if (!newNote.trim()) return;

        const newEntry = {
            date: new Date().toISOString(),
            note: newNote
            // user_id handled by backend
        };

        const updatedNotes = [...notes, newEntry];
        setNotes(updatedNotes);
        setNewNote("");

        if (!isNew) {
            try {
                await updateClient(id, { list_of_notes: updatedNotes });
            } catch (err) {
                console.error("Error saving note", err);
            }
        }
    };

    const handleSubmit = async () => {
        setLoading(true);
        setError(null);
        try {
            // Helper to format values based on attribute type
            const formatAttributes = (data, attrs) => {
                const formatted = { ...data };
                attrs.forEach(attr => {
                    formatted[attr.name] = coerceAttributeValue(attr, formatted[attr.name]);
                });
                return formatted;
            };

            const formattedAttributes = formatAttributes(dynamicData, attributes);

            const payload = {
                name,
                attributes: formattedAttributes
            };

            if (isNew) {
                if (tasks.length) payload.list_of_tasks = tasks;
                if (notes.length) payload.list_of_notes = notes;

                const newClient = await createClient(payload);
                if (selectedFile && newClient && newClient.id) {
                    await uploadClientImage(newClient.id, selectedFile);
                }
                navigate(-1);
            } else {
                payload.list_of_tasks = tasks;
                payload.list_of_notes = notes;
                await updateClient(id, payload);
                if (selectedFile) {
                    await uploadClientImage(id, selectedFile);
                }
                navigate(-1);
            }

        } catch (err) {
            console.error("Error saving client", err);
            setError(`Failed to save client. ${err.message || ""}`);
        } finally {
            setLoading(false);
        }
    };

    if (fetching) return <div className="p-10 flex justify-center">Loading...</div>;

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <div className="sticky top-0 z-10 border-b px-4 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card shrink-0">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate(-1)}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div className="min-w-0">
                        <h1 className="text-xl font-semibold truncate">
                            {isNew ? "New Client" : "Edit Client"}
                        </h1>
                        <p className="text-sm text-muted-foreground truncate">
                            {isNew ? "Add a new client" : `Managing details for ${name}`}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={loading || uploading}>
                        {loading ? "Saving..." : "Save Client"}
                    </Button>
                </div>
            </div>

            <div className="flex-1 p-6 max-w-6xl mx-auto w-full">
                {error && (
                    <div className="p-4 mb-6 text-sm text-red-500 bg-red-50 dark:bg-red-500/15 rounded-md border border-red-200 dark:border-red-500/30">
                        {error}
                    </div>
                )}

                <div className="space-y-6">
                    {/* Main Info */}
                    <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">Client Name</Label>
                            <Input
                                id="name"
                                placeholder="e.g. Acme Corp"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Dynamic Attributes */}
                    {attributes.length > 0 && (
                        <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                            <h3 className="font-medium text-lg border-b pb-2">Additional Information</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {attributes.map((attr) => (
                                    <div key={attr.name} className="space-y-2">
                                        <Label htmlFor={attr.name}>{attr.label}</Label>
                                        <DynamicAttributeField
                                            attr={attr}
                                            value={dynamicData[attr.name]}
                                            onChange={(val) => handleDynamicChange(attr.name, val)}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}


                    {/* Sub-tabs (existing clients only) */}
                    {!isNew && (
                        <div className="flex gap-1 border-b overflow-x-auto" role="tablist">
                            {[
                                { key: "contacts", label: "Contacts", count: contacts.length },
                                { key: "services", label: "Services", count: services.length },
                                { key: "followups", label: "Follow-ups", count: followups.length },
                                { key: "tasks", label: "Tasks", count: tasks.length },
                                { key: "files", label: "Files", count: images.length },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`px-4 py-2.5 text-sm font-semibold -mb-px border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                                        activeTab === tab.key
                                            ? "border-[var(--secondary-text)] text-[var(--secondary-text)]"
                                            : "border-transparent text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                    {tab.label}
                                    <span className="ml-1.5 text-xs font-medium text-muted-foreground">{tab.count}</span>
                                </button>
                            ))}
                        </div>
                    )}

                    {!isNew && activeTab === "contacts" && (
                        <div className="space-y-4">
                            <div className="flex justify-end">
                                <Button onClick={() => navigate("/contact/new", { state: { clientId: id } })}>
                                    <Plus className="mr-2 h-4 w-4" /> Add Contact
                                </Button>
                            </div>
                            {relatedLoading ? (
                                <div className="h-24 rounded-lg animate-pulse bg-muted" />
                            ) : contacts.length === 0 ? (
                                <div className="rounded-lg p-8 text-center text-sm text-muted-foreground border bg-card">No contacts yet for this client.</div>
                            ) : (
                                <div className="space-y-2">
                                    {contacts.map((contact) => (
                                        <button
                                            key={contact.id}
                                            type="button"
                                            onClick={() => navigate(`/contact/${contact.id}`)}
                                            className="w-full flex items-center justify-between gap-3 rounded-lg p-4 bg-card border text-left cursor-pointer hover:bg-muted/40 transition-colors"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold truncate">{contact.first_name} {contact.last_name}</p>
                                                <p className="text-xs mt-0.5 text-muted-foreground truncate">
                                                    {[contact.job_title, contact.email, contact.phone].filter(Boolean).join(" · ")}
                                                </p>
                                            </div>
                                            {contact.is_primary && (
                                                <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold bg-muted text-[var(--secondary-text)]">Primary</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {!isNew && activeTab === "services" && (
                        <div className="space-y-4">
                            <div className="flex justify-end">
                                <Button onClick={() => navigate("/service/new", { state: { clientId: id } })}>
                                    <Plus className="mr-2 h-4 w-4" /> Add Service
                                </Button>
                            </div>
                            {relatedLoading ? (
                                <div className="h-24 rounded-lg animate-pulse bg-muted" />
                            ) : services.length === 0 ? (
                                <div className="rounded-lg p-8 text-center text-sm text-muted-foreground border bg-card">No services yet for this client.</div>
                            ) : (
                                <div className="space-y-2">
                                    {services.map((service) => (
                                        <button
                                            key={service.id}
                                            type="button"
                                            onClick={() => navigate(`/service/${service.id}`)}
                                            className="w-full flex items-center justify-between gap-3 rounded-lg p-4 bg-card border text-left cursor-pointer hover:bg-muted/40 transition-colors"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold truncate">{service.name}</p>
                                                {service.billing_type === "recurring" && service.amount && (
                                                    <p className="text-xs mt-0.5 text-muted-foreground">
                                                        ${Math.round(Number(service.amount)).toLocaleString("en-US")} / {service.billing_cycle}
                                                    </p>
                                                )}
                                            </div>
                                            {service.status && (
                                                <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize bg-muted text-[var(--secondary-text)]">{service.status}</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {!isNew && activeTab === "followups" && (
                        <div className="space-y-4">
                            <div className="flex justify-end">
                                <Button onClick={handleAddFollowup}>
                                    <Plus className="mr-2 h-4 w-4" /> Add Follow-up
                                </Button>
                            </div>
                            {followupsLoading ? (
                                <div className="h-24 rounded-lg animate-pulse bg-muted" />
                            ) : followups.length === 0 ? (
                                <div className="rounded-lg p-8 text-center text-sm text-muted-foreground border bg-card">No follow-ups yet for this client's services.</div>
                            ) : (
                                <div className="bg-card p-2 rounded-lg shadow overflow-hidden flex flex-col">
                                    <Table
                                        data={followups}
                                        columns={followupColumns}
                                        onEdit={handleEditFollowup}
                                        onAskDelete={handleDeleteFollowup}
                                        searchable={true}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Tasks & Notes Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6" hidden={!isNew && activeTab !== "tasks"}>
                        {/* Tasks */}
                        <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                            <h3 className="font-medium text-lg border-b pb-2">Tasks</h3>
                            <div className="bg-muted/30 p-3 rounded-md space-y-2">
                                <div className="flex flex-col gap-2">
                                    <div className="space-y-1">
                                        <Label className="text-xs">Description</Label>
                                        <Input
                                            value={newTaskDesc}
                                            onChange={(e) => setNewTaskDesc(e.target.value)}
                                            placeholder="Task description..."
                                        />
                                    </div>
                                    <div className="flex gap-2">
                                        <div className="w-1/2 space-y-1">
                                            <Label className="text-xs">Date</Label>
                                            <DateInput value={newTaskDate} onChange={(e) => setNewTaskDate(e.target.value)} />
                                        </div>
                                        <div className="w-1/2 flex items-center justify-end gap-2 pt-6">
                                            <Checkbox id="new-completed" checked={newTaskCompleted} onCheckedChange={setNewTaskCompleted} />
                                            <Label htmlFor="new-completed" className="text-sm">Done</Label>
                                            <Button size="sm" onClick={addTask} disabled={!newTaskDesc}>Add</Button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                                {tasks.length === 0 ? <p className="text-sm text-muted-foreground italic">No tasks.</p> : tasks.map((task, idx) => (
                                    <div key={idx} className="flex items-center justify-between p-3 bg-muted/20 border rounded-md">
                                        <div className="flex items-center gap-3">
                                            <Checkbox
                                                checked={task.completed}
                                                onCheckedChange={() => toggleTask(idx)}
                                                disabled={task.user_id && user?.id && String(task.user_id) !== String(user.id)}
                                            />
                                            <div className={task.completed ? "line-through text-muted-foreground" : ""}>
                                                <p className="text-sm font-medium">{task.task || task.description}</p>
                                                <div className="flex gap-2 text-xs text-muted-foreground">
                                                    <span>{task.date}</span>
                                                    {task.user_name && <span>• {task.user_name}</span>}
                                                </div>
                                            </div>
                                        </div>
                                        {(!task.user_id || !user?.id || String(task.user_id) === String(user.id)) && (
                                            <Button variant="ghost" size="sm" onClick={() => removeTask(idx)} className="h-6 w-6 p-0 text-red-500">&times;</Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Notes */}
                        <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                            <h3 className="font-medium text-lg border-b pb-2">Notes</h3>
                            <div className="bg-muted/30 p-3 rounded-md space-y-2">
                                <div className="space-y-2">
                                    <Label className="text-xs">New Note</Label>
                                    <Textarea value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Add a note..." className="min-h-[80px]" />
                                    <div className="flex justify-end">
                                        <Button size="sm" onClick={addNote} disabled={!newNote}>Add Note</Button>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-3 max-h-60 overflow-y-auto">
                                {notes.length === 0 ? <p className="text-sm text-muted-foreground italic">No notes.</p> : notes.slice().reverse().map((item, idx) => (
                                    <div key={idx} className="p-3 bg-muted/20 border rounded-md space-y-1">
                                        <p className="text-sm whitespace-pre-wrap">{item.note}</p>
                                        <div className="flex justify-between items-center text-xs text-muted-foreground">
                                            <span>{formatDateTime(item.date)}</span>
                                            {item.user_name && <span>{item.user_name}</span>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Files & Images */}
                    {!isNew && activeTab === "files" && (
                        <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                            <h3 className="font-medium text-lg border-b pb-2">Files & Images</h3>
                            {images.length > 0 ? (
                                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                                    {images.map((img, idx) => (
                                        <div key={img.path || idx} className="relative aspect-square bg-muted rounded-md overflow-hidden border group">
                                            <img src={img.url} alt={`Uploaded ${idx}`} className="w-full h-full object-cover" />
                                            <a href={img.url} target="_blank" rel="noreferrer" className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-medium">
                                                View
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteImage(img.path)}
                                                className="absolute top-1 right-1 z-10 h-5 w-5 flex items-center justify-center rounded-full bg-black/60 text-white text-xs leading-none hover:bg-red-600"
                                                title="Delete image"
                                            >
                                                &times;
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : <p className="text-sm text-muted-foreground italic">No images.</p>}

                            <div className="flex items-end gap-4 max-w-md">
                                <div className="w-full space-y-2">
                                    <Label>Upload New Image</Label>
                                    <Input id="file-upload" type="file" accept="image/*" onChange={handleFileChange} />
                                </div>
                                <Button type="button" onClick={handleUpload} disabled={!selectedFile || uploading} variant="secondary">
                                    {uploading ? "..." : "Upload"}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <FollowupModal
                isOpen={followupModalOpen}
                onClose={() => setFollowupModalOpen(false)}
                onFollowupSaved={fetchClientFollowups}
                followupToEdit={followupToEdit}
                serviceId={followupServiceId}
            />
        </div>
    );
};
