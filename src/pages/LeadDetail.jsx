import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { getLeadClientAttributes, createLead, updateLead, uploadLeadImage, deleteLeadImage, getLead, archiveLead, unarchiveLead, getLeadEvents } from "../services/leadService";
import { getPipelineAttributes } from "../services/pipelineAttributeService";
import { getPipelines } from "../services/pipelineService";
import { getCatalogueItems } from "../services/catalogueService";
import { VariantSelect } from "../components/VariantSelect";
import { KIND_OPTIONS, itemKind, itemsOfKind, itemLabel } from "../lib/catalogueKinds";
import { sellableVariants } from "../lib/variants";
import { getSales } from "../services/salesService";
import { getClients } from "../services/clientService";
import { getQuotations } from "../services/quotationService";
import { getSentEmails } from "../services/communicationService";
import { useAuth } from "../context/AuthContext";

// UI Components
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Checkbox } from "../components/ui/checkbox";
import { Textarea } from "../components/ui/textarea";
import { ArrowLeft, MoreVertical, FileText, Plus, Mail, CalendarDays, MapPin, Video } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "../components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { DateInput } from "../components/ui/date-input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import { SendEmailModal } from "../components/SendEmailModal";
import { ViewEmailModal } from "../components/ViewEmailModal";
import { LeadContractPanel } from "../components/LeadContractPanel";
import { listContractsForLead } from "../services/contractService";
import { LeadMeetingDocumentPanel } from "../components/LeadMeetingDocumentPanel";
import { DynamicAttributeField } from "../components/attributes/DynamicAttributeField";
import { coerceAttributeValue, collectAttributeValuesByType, emptyValueFor, normalizeOptions } from "../utils/attributeTypes";
import { formatDateTime } from "../utils/tz";
import { StageStepper } from "../components/leads/StageStepper";
import { LeadSummaryCard } from "../components/leads/LeadSummaryCard";
import Swal from "sweetalert2";
import { formatDecimal } from "@/lib/utils";
import { todayISO } from "@/utils/tz";

export const LeadDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isFeatureEnabled } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();

    // Tab state lives in the URL (not defaultValue) so that navigating away
    // (e.g. into a Quotation) and hitting the browser Back button lands
    // back on the same tab instead of always resetting to "Info".
    const activeTab = searchParams.get('tab') || 'info';
    const handleTabChange = (tab) => {
        setSearchParams(prev => {
            const next = new URLSearchParams(prev);
            next.set('tab', tab);
            return next;
        }, { replace: true });
    };

    const isNew = id === "new";
    // Check if we passed state via navigation (e.g. pipelineId for new lead)
    const pipelineId = location.state?.pipelineId;

    const [attributes, setAttributes] = useState([]);
    const [clientAttributes, setClientAttributes] = useState([]);
    const [activePipelineId, setActivePipelineId] = useState(pipelineId || null);
    const [pipelines, setPipelines] = useState([]);
    const [catalogueOptions, setCatalogueOptions] = useState([]);
    const [salesUsers, setSalesUsers] = useState([]);
    const [formData, setFormData] = useState({});
    const [clientInfoData, setClientInfoData] = useState({});
    const [itemsList, setItemsList] = useState([]);
    const [chosenKind, setChosenKind] = useState(null);
    const [quotations, setQuotations] = useState([]);
    const [sentEmails, setSentEmails] = useState([]);
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [viewingEmail, setViewingEmail] = useState(null);
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(!isNew);
    const [error, setError] = useState(null);

    // Standard static fields for a Lead
    const [name, setName] = useState("");
    const [selectedResponsible, setSelectedResponsible] = useState("");
    const [possibleClient, setPossibleClient] = useState("");
    const [clients, setClients] = useState([]);
    const [currentStage, setCurrentStage] = useState("");
    const [changingStage, setChangingStage] = useState(false);
    const [showLostModal, setShowLostModal] = useState(false);
    const [lostReason, setLostReason] = useState("");
    const [movingToLost, setMovingToLost] = useState(false);
    const [isArchived, setIsArchived] = useState(false);
    const [createdAt, setCreatedAt] = useState("");
    const [archiving, setArchiving] = useState(false);

    // File upload state
    const [uploading, setUploading] = useState(false);
    const [images, setImages] = useState([]);
    const [selectedFile, setSelectedFile] = useState(null);

    // Task state
    const [tasks, setTasks] = useState([]);
    const [newTaskDate, setNewTaskDate] = useState(todayISO());
    const [newTaskDesc, setNewTaskDesc] = useState("");
    const [newTaskCompleted, setNewTaskCompleted] = useState(false);

    // Notes state
    const [notes, setNotes] = useState([]);
    const [newNote, setNewNote] = useState("");

    // Events this lead participated in (via attendee→lead links). Loaded lazily.
    const [leadEvents, setLeadEvents] = useState({ from_event: false, attendee: null, events: [] });
    const [leadEventsLoading, setLeadEventsLoading] = useState(false);

    // Load the lead's event participation once for a real (saved) lead.
    useEffect(() => {
        if (isNew || !id) return;
        setLeadEventsLoading(true);
        getLeadEvents(id)
            .then((res) => setLeadEvents({
                from_event: !!res.from_event,
                attendee: res.attendee || null,
                events: Array.isArray(res.events) ? res.events : [],
            }))
            .catch(() => {})
            .finally(() => setLeadEventsLoading(false));
    }, [id, isNew]);

    // Whether this lead has a Contract at all — keeps the Contract tab visible
    // after moving to "Won" (not just while parked on the "Contract" stage),
    // so a signed contract stays reachable once the deal is closed.
    const [hasContract, setHasContract] = useState(false);
    useEffect(() => {
        if (isNew || !id || !isFeatureEnabled("contracts")) return;
        listContractsForLead(id)
            .then((list) => {
                const results = Array.isArray(list) ? list : (list.results || []);
                setHasContract(results.length > 0);
            })
            .catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, isNew]);

    // Detect first/last name dynamic attributes (case-insensitive label match)
    const firstNameAttr = attributes.find(a => a.label?.toLowerCase() === 'first name');
    const lastNameAttr = attributes.find(a => a.label?.toLowerCase() === 'last name');
    const isAutoName = !!(firstNameAttr || lastNameAttr);

    // Real email-attribute values (type === 'email', not a label-text guess)
    // found on the lead itself and on the embedded client, for the generic
    // "New Email" composer's recipient picker — a lead can have more than
    // one (e.g. "Contact Email" + "Billing Email"), so this collects all of
    // them rather than picking just one.
    const emailOptions = [
        ...collectAttributeValuesByType(attributes, formData, 'email'),
        ...collectAttributeValuesByType(clientAttributes, clientInfoData, 'email'),
    ].filter((opt, idx, arr) => arr.findIndex(o => o.value === opt.value) === idx);

    // Auto-populate name from first/last name dynamic attributes
    useEffect(() => {
        if (!isAutoName) return;
        const first = firstNameAttr ? (formData[firstNameAttr.name] || "").trim() : "";
        const last = lastNameAttr ? (formData[lastNameAttr.name] || "").trim() : "";
        setName([first, last].filter(Boolean).join(" "));
    }, [formData, attributes]);

    useEffect(() => {
        const init = async () => {
            setFetching(true);
            try {
                fetchSalesUsers().catch(e => console.error(e));
                fetchClients().catch(e => console.error(e));
                fetchPipelines().catch(e => console.error(e));

                if (!isNew) {
                    // Load lead first so we know its pipeline
                    const data = await getLead(id);
                    const pid = data.pipeline?.id || data.pipeline || null;
                    if (pid) setActivePipelineId(String(pid));
                    // fetchAttributes will be triggered by useEffect on activePipelineId
                    populateForm(data);
                } else {
                    // For new leads pipelineId comes from navigation state
                    if (pipelineId) {
                        setActivePipelineId(String(pipelineId));
                    }
                    setName("");
                    setPossibleClient("");
                    if (user?.id) setSelectedResponsible(String(user.id));
                }
            } catch (err) {
                console.error("Initialization error", err);
                setError("Failed to load page data.");
                setClientInfoData({});
                setItemsList([]);
            } finally {
                setFetching(false);
            }
        };
        init();
    }, [id, isNew]);

    // Reactive attribute fetching
    useEffect(() => {
        if (activePipelineId) {
            fetchAttributes(activePipelineId);
        } else {
            // Fetch at least client attributes and catalog even if no pipeline
            fetchAttributes(null);
        }
    }, [activePipelineId]);

    // Keep the list's remembered pipeline (Lead.jsx's LEAD_PIPELINE_STORAGE_KEY)
    // in sync when creating a lead: navigate(-1) after save returns to a list
    // that reads this key once on mount, so picking a different pipeline here
    // (via the form's own selector) must be persisted or the list snaps back
    // to whatever pipeline was selected before this form was opened.
    useEffect(() => {
        if (isNew && activePipelineId) {
            localStorage.setItem('lead_selected_pipeline_id', activePipelineId);
        }
    }, [isNew, activePipelineId]);

    const loadQuotations = async () => {
        if (isNew) return;
        try {
            const data = await getQuotations({ lead: id });
            setQuotations(Array.isArray(data) ? data : []);
        } catch {
            // non-fatal — the Quotations card just stays empty
        }
    };

    const loadSentEmails = async () => {
        if (isNew) return;
        try {
            const data = await getSentEmails({ lead: id });
            setSentEmails(Array.isArray(data) ? data : []);
        } catch {
            // non-fatal — the Emails card just stays empty
        }
    };

    useEffect(() => {
        loadQuotations();
        loadSentEmails();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    const populateForm = (leadData) => {
        setName(leadData.name || "");
        setCurrentStage(leadData.stage || "");
        setIsArchived(!!leadData.is_archived);
        setCreatedAt(leadData.created_at || "");

        // Capture pipeline so attributes can be fetched from the right pipeline
        const pid = leadData.pipeline?.id || leadData.pipeline || null;
        if (pid) setActivePipelineId(String(pid));

        // Handle responsible
        const respId = leadData.responsible?.id || leadData.responsible || "";
        setSelectedResponsible(String(respId));

        // Handle possible client
        const clientId = leadData.possible_client?.id || leadData.possible_client || "";
        setPossibleClient(String(clientId));

        // Populate dynamic attributes
        // formData state is initialized in fetchAttributes, but we update it here
        setFormData(prev => {
            const updated = { ...prev };
            // We need attributes loaded to know keys, but generally keys match attribute names
            // If attributes aren't loaded yet, this might be partial. 
            // In init(), we await fetchAttributes() first, providing the structure.

            // Map leadData values to formData
            if (leadData.attributes) {
                Object.keys(leadData.attributes).forEach(key => {
                    updated[key] = leadData.attributes[key];
                });
            }
            // Also check root level for attribute keys if needed, dependent on backend response structure
            return updated;
        });

        setClientInfoData(leadData.client_attributes || leadData.client_info || {});
        
        const existingItems = leadData.items || [];
        const formattedItems = existingItems.map(item => ({
            catalogue_item: item.catalogue_item?.id || item.catalogue_item || "",
            variant: item.variant?.id || item.variant || "",
            quantity: item.quantity || 1,
            custom_price: item.custom_price || ""
        }));
        setItemsList(formattedItems);

        setImages(leadData.list_of_images || []);
        setTasks(leadData.list_of_tasks || []);
        setNotes(leadData.list_of_notes || leadData.list_of_follow_ups || []);
    };

    const fetchSalesUsers = async () => {
        try {
            const data = await getSales();
            setSalesUsers(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Error fetching sales users", err);
        }
    };

    const fetchClients = async () => {
        try {
            const data = await getClients();
            console.log("Fetched clients:", data);
            setClients(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Error fetching clients", err);
        }
    };

    const fetchPipelines = async () => {
        try {
            const data = await getPipelines();
            setPipelines(Array.isArray(data) ? data : (data.results || []));
        } catch (err) {
            console.error("Error fetching pipelines", err);
        }
    };



    const fetchAttributes = async (resolvedPipelineId) => {
        try {
            const pid = resolvedPipelineId || activePipelineId;
            const [leadAttrs, clientAttrs, catalogueRes] = await Promise.all([
                pid ? getPipelineAttributes(pid) : Promise.resolve([]),
                getLeadClientAttributes(),
                getCatalogueItems({ is_active: true })
            ]);

            // Helper to process options
            const processAttrs = (attrs) => attrs.map(attr => {
                const options = normalizeOptions(attr.options || attr.list_values);
                return { ...attr, options };
            });

            const processedLeadAttrs = processAttrs(leadAttrs);
            const processedClientAttrs = processAttrs(clientAttrs);

            setAttributes(processedLeadAttrs);
            setClientAttributes(processedClientAttrs);

            const catalog = Array.isArray(catalogueRes) ? catalogueRes : (catalogueRes.results || []);
            
            // Sort catalog by type, then by name
            catalog.sort((a, b) => {
                const typeA = a.type || '';
                const typeB = b.type || '';
                if (typeA !== typeB) return typeA.localeCompare(typeB);
                const nameA = a.name || '';
                const nameB = b.name || '';
                return nameA.localeCompare(nameB);
            });

            setCatalogueOptions(catalog);

            // Initialize form data keys
            const initialData = {};
            processedLeadAttrs.forEach(attr => {
                initialData[attr.name] = emptyValueFor(attr);
            });

            setFormData(prev => {
                const merged = { ...initialData };
                // Merge existing values from 'prev' (the lead data already loaded)
                Object.keys(prev).forEach(key => {
                    if (prev[key] !== undefined && prev[key] !== "" && prev[key] !== false) {
                        merged[key] = prev[key];
                    }
                });
                return merged;
            });

            // Initialize client info keys if needed, but normally populated from lead data or empty
            // We can ensure keys exist
            setClientInfoData(prev => {
                const updated = { ...prev };
                processedClientAttrs.forEach(attr => {
                    if (updated[attr.name] === undefined) {
                        updated[attr.name] = emptyValueFor(attr);
                    }
                });
                return updated;
            });

        } catch (err) {
            console.error("Error fetching attributes", err);
            setError("Failed to load form attributes.");
        }
    };

    const handleAttributeChange = (name, value) => {
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleClientAttributeChange = (name, value) => {
        setClientInfoData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // Items list management
    const addItem = () => {
        setItemsList([...itemsList, { catalogue_item: "", variant: "", quantity: 1, custom_price: "" }]);
    };

    const removeItem = (index) => {
        setItemsList(itemsList.filter((_, i) => i !== index));
    };

    // A lead sells products OR services, never both (services can bill recurring,
    // products can't). The kind is what the user picked for this lead, else what its
    // existing lines already are, else "product".
    const lineKinds = new Set(
        itemsList
            .filter(item => item.catalogue_item)
            .map(item => catalogueOptions.find(o => String(o.id) === String(item.catalogue_item)))
            .filter(Boolean)           // skip lines whose catalog item hasn't loaded yet
            .map(itemKind)
    );
    const mixedKinds = lineKinds.size > 1;   // legacy leads created before the rule
    const saleKind = chosenKind ?? (lineKinds.size ? [...lineKinds][0] : "product");

    // Items offered for a line: those of the lead's kind, plus the line's own item if
    // it is the other kind (a legacy mixed lead) so it stays visible and can be removed.
    const optionsFor = (item) => {
        const ofKind = itemsOfKind(catalogueOptions, saleKind);
        const current = catalogueOptions.find(o => String(o.id) === String(item.catalogue_item));
        return current && !ofKind.includes(current) ? [...ofKind, current] : ofKind;
    };

    const handleSaleKindChange = async (kind) => {
        if (kind === saleKind) return;
        if (itemsList.some(item => item.catalogue_item)) {
            const { isConfirmed } = await Swal.fire({
                title: `Switch to ${kind === "product" ? "products" : "services"}?`,
                text: "A lead sells either products or services, so the lines you already added will be removed.",
                icon: "warning", showCancelButton: true, confirmButtonText: "Switch and clear lines",
            });
            if (!isConfirmed) return;
        }
        setChosenKind(kind);
        setItemsList([]);
    };

    const handleItemChange = (index, field, value) => {
        const updatedList = [...itemsList];
        updatedList[index] = { ...updatedList[index], [field]: value };

        if (field === "catalogue_item") {
            const catalogueItem = catalogueOptions.find(opt => String(opt.id) === String(value));
            updatedList[index].custom_price = catalogueItem ? catalogueItem.base_price : "";
            updatedList[index].variant = "";   // a different item has different variants
        }

        if (field === "variant") {
            const catalogueItem = catalogueOptions.find(opt => String(opt.id) === String(updatedList[index].catalogue_item));
            const variant = (catalogueItem?.variants || []).find(v => String(v.id) === String(value));
            if (variant) updatedList[index].custom_price = variant.effective_price;
        }

        setItemsList(updatedList);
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
            const res = await uploadLeadImage(id, selectedFile);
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
            const res = await deleteLeadImage(id, path);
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
                await updateLead(id, { list_of_tasks: updatedTasks });
            } catch (err) {
                console.error("Error adding task", err);
                setError("Failed to save task immediately.");
            }
        }
    };

    const removeTask = async (index) => {
        const newTasks = tasks.filter((_, i) => i !== index);
        setTasks(newTasks);
        if (!isNew) {
            await updateLead(id, { list_of_tasks: newTasks });
        }
    };

    const toggleTask = async (index) => {
        const newTasks = [...tasks];
        newTasks[index].completed = !newTasks[index].completed;
        setTasks(newTasks);
        if (!isNew) {
            await updateLead(id, { list_of_tasks: newTasks });
        }
    };

    // --- Note Management ---
    const addNote = async () => {
        if (!newNote.trim()) return;

        const newEntry = {
            date: new Date().toISOString(),
            note: newNote,
            // user_id and user_name are handled by backend
        };

        const updatedNotes = [...notes, newEntry];
        setNotes(updatedNotes);
        setNewNote("");

        if (!isNew) {
            try {
                await updateLead(id, { list_of_notes: updatedNotes });
            } catch (err) {
                console.error("Error adding note", err);
                setError("Failed to save note immediately.");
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

            const formattedAttributes = formatAttributes(formData, attributes);
            const formattedClientAttributes = formatAttributes(clientInfoData, clientAttributes);

            if (mixedKinds) {
                setError("A lead sells either products or services, not both. Remove one kind (or move it to a separate lead) before saving.");
                setLoading(false);
                return;
            }

            const missingVariant = itemsList.find(item => {
                const option = catalogueOptions.find(o => String(o.id) === String(item.catalogue_item));
                return item.catalogue_item && !item.variant && sellableVariants(option).length > 0;
            });
            if (missingVariant) {
                const option = catalogueOptions.find(o => String(o.id) === String(missingVariant.catalogue_item));
                setError(`Choose a variant for "${option?.name}" (e.g. its color or size).`);
                setLoading(false);
                return;
            }

            const finalItems = itemsList
                .filter(item => item.catalogue_item)
                .map(item => ({
                    catalogue_item: item.catalogue_item,
                    variant: item.variant || null,
                    quantity: Number(item.quantity) || 1,
                    custom_price: item.custom_price ? Number(item.custom_price) : null,
                    attributes: {}
                }));

            const payload = {
                name,
                attributes: formattedAttributes,
                client_attributes: formattedClientAttributes,
                items: finalItems,
                responsible: selectedResponsible,
                possible_client: (possibleClient === "new_client" || !possibleClient) ? null : possibleClient,
            };

            console.log("LEAD DETAIL PAYLOAD:", payload);

            if (isNew) {
                payload.pipeline = activePipelineId;
                // Include initial tasks/notes for creation if needed, typically backend handles empty lists
                // But generally users add tasks/notes AFTER getting an ID.
                // If we want to support adding them during creation, we pass them in payload:
                if (tasks.length) payload.list_of_tasks = tasks;
                if (notes.length) payload.list_of_notes = notes;

                const newLead = await createLead(payload);
                if (selectedFile && newLead && newLead.id) {
                    await uploadLeadImage(newLead.id, selectedFile);
                }
                navigate(-1); // Go back
            } else {
                payload.list_of_tasks = tasks;
                payload.list_of_notes = notes;
                await updateLead(id, payload);
                if (selectedFile) {
                    await uploadLeadImage(id, selectedFile);
                }
                navigate(-1); // Go back
            }
        } catch (err) {
            console.error("Error saving lead", err);
            setError(`Failed to save opportunity. ${err.message || ""}`);
        } finally {
            setLoading(false);
        }
    };

    const handleMoveToLost = async () => {
        if (!lostReason.trim()) return;
        setMovingToLost(true);
        try {
            await updateLead(id, { stage: "Lost", lost_reason: lostReason.trim() });
            navigate(-1);
        } catch (err) {
            console.error("Error moving lead to lost", err);
        } finally {
            setMovingToLost(false);
        }
    };

    const handleToggleArchive = async () => {
        const willArchive = !isArchived;
        const confirm = await Swal.fire({
            title: willArchive ? 'Archive this lead?' : 'Unarchive this lead?',
            text: willArchive
                ? 'It will be hidden from the pipeline board until you unarchive it.'
                : 'It will show up in the pipeline board again.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: willArchive ? 'Archive' : 'Unarchive',
        });
        if (!confirm.isConfirmed) return;

        setArchiving(true);
        try {
            const updated = willArchive ? await archiveLead(id) : await unarchiveLead(id);
            setIsArchived(!!updated.is_archived);
        } catch (err) {
            console.error("Failed to toggle archive state", err);
            Swal.fire('Error', err.message || 'Could not update the archive state.', 'error');
        } finally {
            setArchiving(false);
        }
    };

    const handleStageChange = async (newStage) => {
        if (!newStage || newStage === currentStage) return;
        const previousStage = currentStage;
        setCurrentStage(newStage);
        setChangingStage(true);
        try {
            await updateLead(id, { stage: newStage });
        } catch (err) {
            console.error("Failed to update stage", err);
            setCurrentStage(previousStage);
            Swal.fire('Cannot move lead', err.message || 'The stage change was rejected.', 'error');
        } finally {
            setChangingStage(false);
        }
    };

    if (fetching) {
        return <div className="p-10 flex justify-center">Loading...</div>;
    }

    const activePipeline = pipelines.find(p => String(p.id) === String(activePipelineId));
    const availableStages = (activePipeline?.stages || [])
        .filter(s => (s.name || '').toLowerCase() !== 'lost')
        .sort((a, b) => (a.order || 0) - (b.order || 0));

    // Moving to "Won" closes the deal and creates its client, services and invoices, so ask first.
    const handleStepClick = async (stageName) => {
        if (stageName.toLowerCase() === "won") {
            const confirm = await Swal.fire({
                title: "Mark this deal as won?", icon: "question", showCancelButton: true, confirmButtonText: "Yes, mark as won",
                text: "This creates the client's services and invoices from the items on this lead.",
            });
            if (!confirm.isConfirmed) return;
        }
        handleStageChange(stageName);
    };

    // Summary card: what the items add up to, what they are, and the people involved.
    const dealValue = itemsList.reduce((sum, item) => sum + (Number(item.custom_price) || 0) * (Number(item.quantity) || 0), 0);
    const itemKinds = new Set(itemsList.map((item) => catalogueOptions.find((c) => String(c.id) === String(item.catalogue_item))).filter(Boolean).map(itemKind));
    const summarySells = itemKinds.size === 0 ? null : itemKinds.size === 1 ? [...itemKinds][0] : "mixed";
    const personName = (person) => person?.name || person?.username || "";

    // Visible while parked on the reserved "Contract" stage, and still after
    // moving to "Won" as long as a Contract actually exists — so a signed
    // contract stays reachable once the deal is closed.
    const showContractTab = !isNew && isFeatureEnabled("contracts")
        && (currentStage === "Contract" || (currentStage === "Won" && hasContract));

    // Unlike the Contract tab, meeting documents aren't tied to any reserved
    // pipeline stage — the agenda is a one-off document useful at any point
    // in the deal, so this is just the feature flag.
    const showMeetingDocumentsTab = !isNew && isFeatureEnabled("meeting_documents");

    return (
        <div className="min-h-screen bg-background flex flex-col">
            {/* Header */}
            <div className="sticky top-0 z-10 border-b px-4 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card shrink-0">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate(-1)}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-semibold truncate">
                                {isNew ? "New Opportunity" : (name || "Opportunity")}
                            </h1>
                            {!isNew && isArchived && (
                                <span className="shrink-0" style={{ fontSize: "12px", backgroundColor: "var(--border)", color: "var(--muted-foreground)", border: "1px solid var(--border)", borderRadius: "12px", padding: "2px 10px", fontWeight: 600, display: "flex", alignItems: "center" }}>
                                    Archived
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">
                            {isNew ? "Create a new sales opportunity" : [activePipeline?.name, currentStage].filter(Boolean).join(" · ")}
                        </p>
                    </div>
                </div>

                {/* Desktop actions */}
                <div className="hidden sm:flex items-center gap-2 shrink-0">
                    {!isNew && (
                        <button
                            type="button"
                            onClick={() => { setLostReason(""); setShowLostModal(true); }}
                            style={{ display: "flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 14px", borderRadius: "6px", border: "1px solid #f9a8a8", backgroundColor: "transparent", color: "#b91c1c", fontSize: "13px", fontWeight: 500, cursor: "pointer", transition: "all 0.2s" }}>
                            Move to Lost
                        </button>
                    )}
                    {!isNew && (
                        <button
                            type="button"
                            onClick={handleToggleArchive}
                            disabled={archiving}
                            style={{ display: "flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 14px", borderRadius: "6px", border: "1px solid var(--border)", backgroundColor: "transparent", color: "var(--muted-foreground)", fontSize: "13px", fontWeight: 500, cursor: archiving ? "not-allowed" : "pointer", transition: "all 0.2s", opacity: archiving ? 0.6 : 1 }}>
                            {archiving ? "Saving…" : isArchived ? "Unarchive" : "Archive"}
                        </button>
                    )}
                    <Button variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={loading || uploading}>
                        {loading ? "Saving..." : "Save Opportunity"}
                    </Button>
                </div>

                {/* Mobile actions — compact: stage + overflow menu, then full-width Cancel/Save */}
                {!isNew && (
                <div className="flex sm:hidden items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0">
                                <MoreVertical className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setLostReason(""); setShowLostModal(true); }} className="text-red-600 focus:text-red-600">
                                Move to Lost
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={handleToggleArchive} disabled={archiving}>
                                {archiving ? "Saving…" : isArchived ? "Unarchive" : "Archive"}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                )}
                <div className="flex sm:hidden items-center gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => navigate(-1)}>Cancel</Button>
                    <Button className="flex-1" onClick={handleSubmit} disabled={loading || uploading}>
                        {loading ? "Saving..." : "Save Opportunity"}
                    </Button>
                </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 p-6 max-w-6xl mx-auto w-full">
                {error && (
                    <div className="p-4 mb-6 text-sm text-red-500 bg-red-50 dark:bg-red-500/15 rounded-md border border-red-200 dark:border-red-500/30">
                        {error}
                    </div>
                )}

                {!isNew && availableStages.length > 0 && (
                    <div className="mb-6 rounded-xl border bg-card px-4 py-3 shadow-sm">
                        <StageStepper stages={availableStages} current={currentStage} onSelect={handleStepClick} disabled={changingStage} />
                    </div>
                )}

                <div className={isNew ? "" : "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"}>
                <div className="min-w-0">
                <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
                    <TabsList>
                        <TabsTrigger value="info">Info</TabsTrigger>
                        <TabsTrigger value="communication">Communication</TabsTrigger>
                        <TabsTrigger value="tasks">Tasks, Notes & Files</TabsTrigger>
                        {leadEvents.from_event && <TabsTrigger value="events">Events</TabsTrigger>}
                        {showContractTab && (
                            <TabsTrigger value="contract">Contract</TabsTrigger>
                        )}
                        {showMeetingDocumentsTab && (
                            <TabsTrigger value="meeting-documents">Meeting Documents</TabsTrigger>
                        )}
                    </TabsList>

                <TabsContent value="info" className="space-y-6 mt-0">
                    {/* Main Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-card p-6 rounded-lg border shadow-sm">
                        {/* Responsible Field */}
                        <div className="space-y-2">
                            <Label htmlFor="responsible">Responsible</Label>
                            <Select
                                value={selectedResponsible}
                                onValueChange={setSelectedResponsible}
                            >
                                <SelectTrigger id="responsible" className="w-full">
                                    <SelectValue placeholder="Select a responsible person" />
                                </SelectTrigger>
                                <SelectContent>
                                    {salesUsers.map(user => (
                                        <SelectItem key={user.id} value={String(user.id)}>
                                            {user.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Possible Client Field */}
                        <div className="space-y-2">
                            <Label htmlFor="possible-client">Possible Client</Label>
                            <Select
                                value={possibleClient}
                                onValueChange={setPossibleClient}
                            >
                                <SelectTrigger id="possible-client" className="w-full">
                                    <SelectValue placeholder="Select a client (optional)" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="new_client">+ New Client</SelectItem>
                                    {clients.map(client => (
                                        <SelectItem key={client.id} value={String(client.id)}>
                                            {client.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Static Name Field */}
                        <div className="space-y-2">
                            <Label htmlFor="lead-name" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                Opportunity Name
                                {isAutoName && (
                                    <span style={{ fontSize: "11px", color: "#9b948e", fontWeight: 400 }}>
                                        (auto from First / Last Name)
                                    </span>
                                )}
                            </Label>
                            <input
                                id="lead-name"
                                placeholder={isAutoName ? "Auto-filled from First / Last Name" : "e.g. Acme Corp Deal"}
                                value={name}
                                onChange={isAutoName ? undefined : (e) => setName(e.target.value)}
                                readOnly={isAutoName}
                                style={{
                                    width: "100%", height: "36px", padding: "0 12px",
                                    borderRadius: "6px", border: "1px solid var(--border)",
                                    backgroundColor: isAutoName ? "var(--card)" : "var(--background)",
                                    color: isAutoName ? "#9b948e" : "var(--foreground)",
                                    fontSize: "14px", cursor: isAutoName ? "default" : "text",
                                    outline: "none", boxSizing: "border-box",
                                }}
                            />
                        </div>

                        {/* Pipeline Selection (Only for New Leads) */}
                        {isNew && (
                            <div className="space-y-2">
                                <Label htmlFor="pipeline-select">Pipeline *</Label>
                                <Select
                                    value={activePipelineId}
                                    onValueChange={setActivePipelineId}
                                >
                                    <SelectTrigger id="pipeline-select" className="w-full">
                                        <SelectValue placeholder="Select a pipeline" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {pipelines.map(p => (
                                            <SelectItem key={p.id} value={String(p.id)}>
                                                {p.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>

                    {/* Dynamic Attributes */}
                    <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                        <h3 className="font-medium text-lg border-b pb-2">Details</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {attributes.map((attr) => (
                                <div key={attr.name} className="space-y-2">
                                    <Label htmlFor={attr.name}>{attr.label}</Label>
                                    <DynamicAttributeField
                                        attr={attr}
                                        value={formData[attr.name]}
                                        onChange={(val) => handleAttributeChange(attr.name, val)}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Client Info */}
                    {clientAttributes.length > 0 && (!possibleClient || possibleClient === 'new_client') && (
                        <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                            <h3 className="font-medium text-lg border-b pb-2">Client Details</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {clientAttributes.map((attr) => (
                                    <div key={attr.name} className="space-y-2">
                                        <Label htmlFor={`client-${attr.name}`}>{attr.label}</Label>
                                        <DynamicAttributeField
                                            attr={attr}
                                            value={clientInfoData[attr.name]}
                                            onChange={(val) => handleClientAttributeChange(attr.name, val)}
                                            idPrefix="client"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Items Info */}
                    <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                        <div className="flex items-center justify-between border-b pb-2">
                            <h3 className="font-medium text-lg">Products & Services</h3>
                            <Button size="sm" type="button" onClick={addItem} variant="outline">
                                + Add Item
                            </Button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <div role="group" aria-label="This lead sells" className="inline-flex rounded-md border bg-muted/30 p-0.5">
                                {KIND_OPTIONS.map((kind) => (
                                    <button
                                        key={kind.value} type="button" aria-pressed={saleKind === kind.value}
                                        onClick={() => handleSaleKindChange(kind.value)}
                                        className={`rounded px-3 py-1 text-sm transition-colors ${saleKind === kind.value ? "bg-primary text-primary-foreground font-medium" : "text-muted-foreground hover:text-foreground"}`}
                                    >
                                        {kind.value === "product" ? "Products" : "Services"}
                                    </button>
                                ))}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                A lead sells one kind or the other.{" "}
                                {saleKind === "service"
                                    ? "Services can be billed recurring (set on each catalog item)."
                                    : "Products are sold once; they can't be billed recurring."}
                            </p>
                        </div>
                        {mixedKinds && (
                            <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/15">
                                This lead mixes products and services, which is no longer allowed. Remove one kind (or move it to a separate lead) before saving.
                            </p>
                        )}

                        {itemsList.length === 0 ? (
                            <p className="text-sm text-muted-foreground italic">No items added.</p>
                        ) : (
                            <div className="border rounded-md overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Item</TableHead>
                                            <TableHead className="w-[120px]">Quantity</TableHead>
                                            <TableHead className="w-[150px]">Custom Price</TableHead>
                                            <TableHead className="w-[50px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {itemsList.map((item, index) => (
                                            <TableRow key={index}>
                                                <TableCell className="p-2">
                                                    <Select
                                                        value={String(item.catalogue_item)}
                                                        onValueChange={(val) => handleItemChange(index, "catalogue_item", val)}
                                                    >
                                                        <SelectTrigger className="h-8 w-full min-w-[200px]">
                                                            <SelectValue placeholder={`Select a ${saleKind}`} />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {optionsFor(item).map((opt) => (
                                                                <SelectItem key={opt.id} value={String(opt.id)}>
                                                                    {itemLabel(opt)}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <div className="mt-1">
                                                        <VariantSelect
                                                            item={catalogueOptions.find(o => String(o.id) === String(item.catalogue_item))}
                                                            value={item.variant}
                                                            onChange={(val) => handleItemChange(index, "variant", val)}
                                                        />
                                                    </div>
                                                </TableCell>
                                                <TableCell className="p-2">
                                                    <Input
                                                        type="number"
                                                        min="1"
                                                        value={item.quantity}
                                                        onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                                                        className="h-8"
                                                    />
                                                </TableCell>
                                                <TableCell className="p-2">
                                                    <Input
                                                        type="number"
                                                        step="0.01"
                                                        placeholder="Default"
                                                        value={item.custom_price || ""}
                                                        onChange={(e) => handleItemChange(index, "custom_price", e.target.value)}
                                                        className="h-8"
                                                    />
                                                </TableCell>
                                                <TableCell className="p-2 text-right">
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-8 w-8 p-0 text-red-500 hover:text-red-700 dark:hover:text-red-300"
                                                        onClick={() => removeItem(index)}
                                                    >
                                                        &times;
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </div>
                </TabsContent>

                <TabsContent value="communication" className="space-y-6 mt-0">
                    {isNew ? (
                        <p className="text-sm text-muted-foreground italic bg-card p-6 rounded-lg border shadow-sm">
                            Save the opportunity first to create quotations or send emails.
                        </p>
                    ) : (
                    <>
                    {/* Quotations */}
                    <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                        <div className="flex items-center justify-between border-b pb-2">
                            <h3 className="font-medium text-lg">Quotations</h3>
                            <Button size="sm" onClick={() => navigate(`/quotation/new?lead=${id}`)}>
                                <Plus className="h-4 w-4 mr-1" /> New Quotation
                            </Button>
                        </div>
                        {quotations.length === 0 ? (
                            <p className="text-sm text-muted-foreground italic">No quotations yet.</p>
                        ) : (
                            <div className="space-y-2">
                                {quotations.map(q => (
                                    <div
                                        key={q.id}
                                        onClick={() => navigate(`/quotation/${q.id}`)}
                                        className="flex items-center justify-between p-3 bg-muted/20 border rounded-md cursor-pointer hover:bg-muted/40 transition-colors"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium truncate">{q.quotation_number}</p>
                                                <p className="text-xs text-muted-foreground">{q.issue_date} · {q.recipient_name || "No recipient"}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3 shrink-0">
                                            <span className="text-sm font-medium">{formatDecimal(q.total)}</span>
                                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted capitalize">{q.status}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Emails */}
                    <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                        <div className="flex items-center justify-between border-b pb-2">
                            <h3 className="font-medium text-lg">Emails</h3>
                            <Button size="sm" onClick={() => setShowEmailModal(true)}>
                                <Mail className="h-4 w-4 mr-1" /> New Email
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground -mt-2">
                            Replies always go to whoever sent the email, not a shared inbox.
                        </p>
                        {sentEmails.length === 0 ? (
                            <p className="text-sm text-muted-foreground italic">No emails sent yet.</p>
                        ) : (
                            <div className="space-y-2">
                                {sentEmails.map(mail => (
                                    <div
                                        key={mail.id}
                                        onClick={() => setViewingEmail(mail)}
                                        className="flex items-center justify-between p-3 bg-muted/20 border rounded-md cursor-pointer hover:bg-muted/40 transition-colors"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium truncate">{mail.subject}</p>
                                                <p className="text-xs text-muted-foreground truncate">
                                                    To {mail.to_email} · Reply-To {mail.reply_to}
                                                    {mail.attachment_name && <> · 📎 {mail.attachment_name}</>}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end shrink-0 text-xs text-muted-foreground">
                                            <span>{formatDateTime(mail.created_at, { second: undefined })}</span>
                                            {mail.sent_by?.name && <span>{mail.sent_by.name}</span>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    </>
                    )}
                </TabsContent>

                <TabsContent value="tasks" className="space-y-6 mt-0">
                    {/* Tasks & Notes Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                                            <DateInput
                                                value={newTaskDate}
                                                onChange={(e) => setNewTaskDate(e.target.value)}
                                            />
                                        </div>
                                        <div className="w-full flex items-center justify-end gap-2 pt-6">
                                            <Checkbox
                                                id="new-completed"
                                                checked={newTaskCompleted}
                                                onCheckedChange={setNewTaskCompleted}
                                            />
                                            <Label htmlFor="new-completed" className="text-sm">Done</Label>
                                            <Button size="sm" onClick={addTask} disabled={!newTaskDesc}>Add</Button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2 max-h-60 overflow-y-auto">
                                {tasks.length === 0 ? (
                                    <p className="text-sm text-muted-foreground italic">No tasks added.</p>
                                ) : (
                                    tasks.map((task, idx) => (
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
                                                <Button variant="ghost" size="sm" onClick={() => removeTask(idx)} className="h-6 w-6 p-0 text-red-500 hover:text-red-700 dark:hover:text-red-300">
                                                    &times;
                                                </Button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Notes */}
                        <div className="bg-card p-6 rounded-lg border shadow-sm space-y-4">
                            <h3 className="font-medium text-lg border-b pb-2">Notes</h3>
                            <div className="bg-muted/30 p-3 rounded-md space-y-2">
                                <div className="space-y-2">
                                    <Label className="text-xs">New Note</Label>
                                    <Textarea
                                        value={newNote}
                                        onChange={(e) => setNewNote(e.target.value)}
                                        placeholder="Add a note..."
                                        className="min-h-[80px]"
                                    />
                                    <div className="flex justify-end">
                                        <Button size="sm" onClick={addNote} disabled={!newNote}>Add Note</Button>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3 max-h-60 overflow-y-auto">
                                {notes.length === 0 ? (
                                    <p className="text-sm text-muted-foreground italic">No notes added.</p>
                                ) : (
                                    notes.slice().reverse().map((item, idx) => (
                                        <div key={idx} className="p-3 bg-muted/20 border rounded-md space-y-1">
                                            <p className="text-sm whitespace-pre-wrap">{item.note}</p>
                                            <div className="flex justify-between items-center text-xs text-muted-foreground">
                                                <span>{formatDateTime(item.date)}</span>
                                                {item.user_name && <span>{item.user_name}</span>}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Files Section */}
                    {!isNew && (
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
                            ) : (
                                <p className="text-sm text-muted-foreground italic">No images uploaded yet.</p>
                            )}

                            <div className="flex items-end gap-4 max-w-md">
                                <div className="w-full space-y-2">
                                    <Label htmlFor="file-upload">Upload New Image</Label>
                                    <Input
                                        id="file-upload"
                                        type="file"
                                        accept="image/*"
                                        onChange={handleFileChange}
                                    />
                                </div>
                                <Button
                                    type="button"
                                    onClick={handleUpload}
                                    disabled={!selectedFile || uploading}
                                    variant="secondary"
                                >
                                    {uploading ? "..." : "Upload"}
                                </Button>
                            </div>
                        </div>
                    )}
                </TabsContent>

                <TabsContent value="events" className="space-y-6 mt-0">
                    {leadEventsLoading ? (
                        <div className="bg-card p-6 rounded-lg border shadow-sm text-sm text-muted-foreground">Loading…</div>
                    ) : !leadEvents.from_event ? (
                        <div className="bg-card p-6 rounded-lg border shadow-sm text-sm text-muted-foreground">
                            This lead did not come from an event.
                        </div>
                    ) : (
                        <>
                            {/* Attendee general info */}
                            {leadEvents.attendee && (
                                <div className="bg-card p-6 rounded-lg border shadow-sm">
                                    <h3 className="text-sm font-semibold mb-4">Attendee information</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                        <div><span className="text-muted-foreground">Name: </span>{leadEvents.attendee.full_name || "—"}</div>
                                        <div><span className="text-muted-foreground">Email: </span>{leadEvents.attendee.email || "—"}</div>
                                        <div><span className="text-muted-foreground">Company: </span>{leadEvents.attendee.company || "—"}</div>
                                        <div><span className="text-muted-foreground">Job title: </span>{leadEvents.attendee.job_title || "—"}</div>
                                        <div><span className="text-muted-foreground">Phone: </span>{leadEvents.attendee.phone || "—"}</div>
                                    </div>
                                </div>
                            )}

                            {/* Participated events */}
                            <div className="bg-card rounded-lg border shadow-sm overflow-hidden">
                                <div className="px-5 py-3 border-b flex items-center gap-2">
                                    <CalendarDays className="h-4 w-4" style={{ color: "var(--secondary-text)" }} />
                                    <span className="text-sm font-semibold">Events participated</span>
                                    <span className="ml-1 text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: "rgba(37,91,1,0.12)", color: "var(--secondary-text)" }}>
                                        {leadEvents.events.length}
                                    </span>
                                </div>
                                <div className="overflow-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr style={{ backgroundColor: "var(--secondary)" }}>
                                                {["Event", "Modality", "Status", "Registered on"].map((h) => (
                                                    <th key={h} className="px-4 py-2 text-xs font-semibold text-left" style={{ color: "var(--secondary-foreground)" }}>{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {leadEvents.events.map((ev) => (
                                                <tr key={ev.id} className="border-b">
                                                    <td className="px-4 py-2 font-medium">{ev.name}</td>
                                                    <td className="px-4 py-2">
                                                        <span className="inline-flex items-center gap-1 text-xs" style={{ color: "var(--muted-foreground)" }}>
                                                            {ev.modality === "Virtual" ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                                                            {ev.modality}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: "var(--card)", color: "var(--muted-foreground)" }}>{ev.status_label}</span>
                                                    </td>
                                                    <td className="px-4 py-2" style={{ color: "var(--muted-foreground)" }}>
                                                        {ev.registered_at ? formatDateTime(ev.registered_at) : "—"}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}
                </TabsContent>

                {showContractTab && (
                    <TabsContent value="contract" className="space-y-6 mt-0">
                        <LeadContractPanel leadId={id} pipelineId={activePipelineId} />
                    </TabsContent>
                )}
                {showMeetingDocumentsTab && (
                    <TabsContent value="meeting-documents" className="space-y-6 mt-0">
                        <LeadMeetingDocumentPanel leadId={id} />
                    </TabsContent>
                )}
                </Tabs>
                </div>
                {!isNew && (
                    <aside className="lg:sticky lg:top-44">
                        <LeadSummaryCard
                            value={dealValue} stage={currentStage} sells={summarySells}
                            client={clients.find((c) => String(c.id) === String(possibleClient))?.name}
                            responsible={personName(salesUsers.find((u) => String(u.id) === String(selectedResponsible)))}
                            pipeline={activePipeline?.name}
                            createdAt={createdAt ? formatDateTime(createdAt) : ""}
                        />
                    </aside>
                )}
                </div>
            </div>

            <SendEmailModal
                open={showEmailModal}
                onClose={() => setShowEmailModal(false)}
                emailOptions={emailOptions}
                lead={id}
                onSent={loadSentEmails}
            />

            <ViewEmailModal email={viewingEmail} onClose={() => setViewingEmail(null)} />

            {/* Move to Lost modal */}
            {showLostModal && (
                <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.45)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
                    <div style={{ backgroundColor: "var(--background)", borderRadius: 8, padding: 32, width: "100%", maxWidth: 440, boxShadow: "0 8px 32px rgba(0,0,0,0.18)" }}>
                        <p style={{ fontSize: 18, fontWeight: 700, color: "#1a1a1a", marginBottom: 8 }}>Move to Lost</p>
                        <p style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 20 }}>
                            Please provide a reason for marking <strong>{name}</strong> as lost.
                        </p>
                        <textarea
                            autoFocus
                            rows={4}
                            placeholder="e.g. Not interested, budget constraints, chose a competitor…"
                            value={lostReason}
                            onChange={(e) => setLostReason(e.target.value)}
                            style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border)", borderRadius: 4, fontSize: 14, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", outline: "none" }}
                        />
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
                            <button
                                type="button"
                                onClick={() => setShowLostModal(false)}
                                style={{ height: 36, padding: "0 16px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--muted-foreground)", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleMoveToLost}
                                disabled={!lostReason.trim() || movingToLost}
                                style={{ height: 36, padding: "0 16px", borderRadius: 6, border: "none", backgroundColor: !lostReason.trim() || movingToLost ? "#f5a0a0" : "#b91c1c", color: "#fff", fontSize: 13, fontWeight: 600, cursor: !lostReason.trim() || movingToLost ? "not-allowed" : "pointer" }}>
                                {movingToLost ? "Saving…" : "Confirm"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
