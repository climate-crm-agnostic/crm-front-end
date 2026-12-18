import { Navigate, Route, Routes, useLocation } from "react-router-dom"
import { Login } from "../pages/Login"
import { NotFound } from "../pages/NotFound"
import { PlanExpired } from "../pages/PlanExpired"
import { Lead } from "../pages/Lead"
import { LeadReassignment } from "../pages/LeadReassignment"
import { Pipeline } from "../pages/Pipeline";
import { Attributes } from "../pages/Attributes";
import { PipelineAttributesAdmin } from "../pages/PipelineAttributesAdmin";
import { Client } from "../pages/Client";
import { Service } from "../pages/Service";
import { Followup } from "../pages/Followup";

import { LeadDetail } from "../pages/LeadDetail";
import { ClientDetail } from "../pages/ClientDetail";
import { ServiceDetail } from "../pages/ServiceDetail";
import { Contact } from "../pages/Contact";
import { ContactDetail } from "../pages/ContactDetail";
import { Category } from "../pages/Category";
import { CategoryDetail } from "../pages/CategoryDetail";
import { Catalogueitem } from "../pages/Catalogueitem";
import { CatalogueitemDetail } from "../pages/CatalogueitemDetail";
import { Invoice } from "../pages/Invoice";
import { InvoiceDetail } from "../pages/InvoiceDetail";
import { Inventory } from "../pages/Inventory";
import { InventoryDetail } from "../pages/InventoryDetail";
import { Asset } from "../pages/Asset";
import { AssetDetail } from "../pages/AssetDetail";
import { Supplier } from "../pages/Supplier";
import { SupplierDetail } from "../pages/SupplierDetail";
import { SupplierBills } from "../pages/SupplierBills";
import { SupplierBillDetail } from "../pages/SupplierBillDetail";
import { SupplierPayments } from "../pages/SupplierPayments";
import { SupplierPaymentDetail } from "../pages/SupplierPaymentDetail";
import { SupplierAccount } from "../pages/SupplierAccount";
import { PayablesAging } from "../pages/PayablesAging";
import { AssetAssignment } from "../pages/AssetAssignment";
import { AssetAssignmentDetail } from "../pages/AssetAssignmentDetail";
import { WebhookList } from "../pages/Webhooks/WebhookList";
import { WebhookDetail } from "../pages/Webhooks/WebhookDetail";
import { ApiGuide } from "../pages/ApiGuide";
import { Faq } from "../pages/Faq";
import { Education } from "../pages/Education";
import { Dashboard } from "../pages/Dashboard";
import { Users } from "../pages/Users";
import { UserDetail } from "../pages/UserDetail";
import { ResetPassword } from "../pages/ResetPassword";
import { ForgotPassword } from "../pages/ForgotPassword";
import { Settings } from "../pages/Settings"
import { ChettAI } from "../pages/ChettAI";
import { KnowledgeBase } from "../pages/KnowledgeBase";
import { Integrations } from "../pages/Integrations";
import { CreditsAdmin } from "../pages/CreditsAdmin";
import { AuditLog } from "../pages/AuditLog";
import { MyInfo } from "../pages/MyInfo";
import { Chat } from "../pages/Chat";
import { Teams } from "../pages/Teams";
import { TeamDetail } from "../pages/TeamDetail";
import { Periods } from "../pages/Periods";
import { Goals } from "../pages/Goals";
import { Indicators } from "../pages/Indicators";
import { IndicatorDetail } from "../pages/IndicatorDetail";
import { Tasks } from "../pages/Tasks";
import { EmailTemplates } from "../pages/Campaigns/EmailTemplates";
import { CampaignList } from "../pages/Campaigns/CampaignList";
import { CallCampaignList } from "../pages/CallCampaigns/CallCampaignList";
import { CallTemplates } from "../pages/CallCampaigns/CallTemplates";
import { Unsubscribe } from "../pages/Unsubscribe";
import { ContractSign } from "../pages/ContractSign";
import { ContractTemplatesPage } from "../pages/ContractTemplatesPage";
import { ContractAIChat } from "../pages/ContractAIChat";
import { MeetingDocumentAIChat } from "../pages/MeetingDocumentAIChat";
import { ContractTemplateEditPage } from "../pages/ContractTemplateEditPage";
import { QuotationDetail } from "../pages/QuotationDetail";
import { Events } from "../pages/Events";
import { EventCreate } from "../pages/EventCreate";
import { EventDetail } from "../pages/EventDetail";
import { EventRegister } from "../pages/EventRegister";
import AdminLayout from "@/layout/AdminLayout"
import { useAuth } from "@/context/AuthContext"
import { PermissionGuard } from "../components/PermissionGuard"
import { FeatureGate } from "../components/FeatureGate"

const LoginValidate = ({ children }) => {
    const { isAuthenticated, loading } = useAuth();
    const location = useLocation();

    if (loading) return null;

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }
    return children;
};

const RedirectIfAuth = ({ children }) => {
    const { isAuthenticated, loading } = useAuth();
    if (loading) return null;
    if (isAuthenticated) return <Navigate to="/" replace />;
    return children;
};


export const RouterApp = () => {

    return (
        <Routes>

            {/* public routes */}
            <Route path="/login" element={<RedirectIfAuth><Login /></RedirectIfAuth>} />
            <Route path="/forgot-password" element={<RedirectIfAuth><ForgotPassword /></RedirectIfAuth>} />
            <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
            <Route path="/plan-expired" element={<PlanExpired />} />
            <Route path="/unsubscribe/:token" element={<Unsubscribe />} />
            <Route path="/event-register/:token" element={<EventRegister />} />
            <Route path="/contracts/sign/:token" element={<ContractSign />} />

            {/* private routes */}

            <Route path="/" element={<LoginValidate><AdminLayout /></LoginValidate>}>
                <Route index element={<Dashboard />} />
                {/*  <Route path="rol" element={<Rol />} /> */}
                <Route path="lead" element={<PermissionGuard requiredPermission="app.add_lead"><Lead /></PermissionGuard>} />
                <Route path="lead/:id" element={<PermissionGuard requiredPermission="app.add_lead"><LeadDetail /></PermissionGuard>} />
                <Route path="lead/:leadId/meeting-documents/ai" element={<PermissionGuard requiredPermission="app.add_lead"><FeatureGate feature="meeting_documents"><MeetingDocumentAIChat /></FeatureGate></PermissionGuard>} />
                <Route path="quotation/:id" element={<PermissionGuard requiredPermission="app.view_quotation"><QuotationDetail /></PermissionGuard>} />
                <Route path="pipeline" element={<PermissionGuard requiredPermission="app.add_pipeline"><Pipeline /></PermissionGuard>} />
                <Route path="pipeline/:pipelineId/contracts" element={<PermissionGuard requiredPermission="app.add_pipeline"><FeatureGate feature="contracts"><ContractTemplatesPage /></FeatureGate></PermissionGuard>} />
                <Route path="pipeline/:pipelineId/contracts/ai" element={<PermissionGuard requiredPermission="app.add_pipeline"><FeatureGate feature="contracts"><ContractAIChat /></FeatureGate></PermissionGuard>} />
                <Route path="pipeline/:pipelineId/contracts/:templateId/edit" element={<PermissionGuard requiredPermission="app.add_pipeline"><FeatureGate feature="contracts"><ContractTemplateEditPage /></FeatureGate></PermissionGuard>} />
                <Route path="attribute" element={<PermissionGuard requiredPermission="app.add_attribute"><Attributes /></PermissionGuard>} />
                <Route path="attribute-pipeline" element={<PermissionGuard requiredPermission="app.add_pipeline"><PipelineAttributesAdmin /></PermissionGuard>} />
                <Route path="client" element={<PermissionGuard requiredPermission="app.add_client"><Client /></PermissionGuard>} />
                <Route path="client/:id" element={<PermissionGuard requiredPermission="app.add_client"><ClientDetail /></PermissionGuard>} />
                <Route path="contact" element={<PermissionGuard requiredPermission="app.add_contact"><Contact /></PermissionGuard>} />
                <Route path="contact/:id" element={<PermissionGuard requiredPermission="app.add_contact"><ContactDetail /></PermissionGuard>} />
                <Route path="service" element={<PermissionGuard requiredPermission="app.view_service"><Service /></PermissionGuard>} />
                <Route path="service/:id" element={<PermissionGuard requiredPermission="app.view_service"><ServiceDetail /></PermissionGuard>} />
                <Route path="category" element={<PermissionGuard requiredPermission="app.add_category"><Category /></PermissionGuard>} />
                <Route path="category/:id" element={<PermissionGuard requiredPermission="app.add_category"><CategoryDetail /></PermissionGuard>} />
                <Route path="catalogue" element={<PermissionGuard requiredPermission="app.add_catalogueitem"><Catalogueitem /></PermissionGuard>} />
                <Route path="catalogue/:id" element={<PermissionGuard requiredPermission="app.add_catalogueitem"><CatalogueitemDetail /></PermissionGuard>} />
                <Route path="invoice" element={<PermissionGuard requiredPermission="app.add_invoice"><Invoice /></PermissionGuard>} />
                <Route path="invoice/:id" element={<PermissionGuard requiredPermission="app.add_invoice"><InvoiceDetail /></PermissionGuard>} />
                <Route path="inventory" element={<PermissionGuard requiredPermission="app.add_inventory"><FeatureGate feature="inventory"><Inventory /></FeatureGate></PermissionGuard>} />
                <Route path="inventory/:id" element={<PermissionGuard requiredPermission="app.add_inventory"><FeatureGate feature="inventory"><InventoryDetail /></FeatureGate></PermissionGuard>} />
                <Route path="asset" element={<PermissionGuard requiredPermission="app.add_asset"><FeatureGate feature="assets"><Asset /></FeatureGate></PermissionGuard>} />
                <Route path="asset/:id" element={<PermissionGuard requiredPermission="app.add_asset"><FeatureGate feature="assets"><AssetDetail /></FeatureGate></PermissionGuard>} />
                <Route path="supplier" element={<PermissionGuard requiredPermission="app.add_supplier"><Supplier /></PermissionGuard>} />
                <Route path="supplier/:id" element={<PermissionGuard requiredPermission="app.add_supplier"><SupplierDetail /></PermissionGuard>} />
                <Route path="supplier-bill" element={<PermissionGuard requiredPermission="app.view_supplierbill"><FeatureGate feature="accounts_payable"><SupplierBills /></FeatureGate></PermissionGuard>} />
                <Route path="supplier-bill/:id" element={<PermissionGuard requiredPermission="app.view_supplierbill"><FeatureGate feature="accounts_payable"><SupplierBillDetail /></FeatureGate></PermissionGuard>} />
                <Route path="supplier-payment" element={<PermissionGuard requiredPermission="app.view_supplierpayment"><FeatureGate feature="accounts_payable"><SupplierPayments /></FeatureGate></PermissionGuard>} />
                <Route path="supplier/:id/account" element={<PermissionGuard requiredPermission="app.view_supplierbill"><FeatureGate feature="accounts_payable"><SupplierAccount /></FeatureGate></PermissionGuard>} />
                <Route path="payables-aging" element={<PermissionGuard requiredPermission="app.view_supplierbill"><FeatureGate feature="accounts_payable"><PayablesAging /></FeatureGate></PermissionGuard>} />
                <Route path="supplier-payment/:id" element={<PermissionGuard requiredPermission="app.view_supplierpayment"><FeatureGate feature="accounts_payable"><SupplierPaymentDetail /></FeatureGate></PermissionGuard>} />
                <Route path="assetassignment" element={<PermissionGuard requiredPermission="app.add_assetassignment"><FeatureGate feature="assets"><AssetAssignment /></FeatureGate></PermissionGuard>} />
                <Route path="assetassignment/:id" element={<PermissionGuard requiredPermission="app.add_assetassignment"><FeatureGate feature="assets"><AssetAssignmentDetail /></FeatureGate></PermissionGuard>} />
                <Route path="followup" element={<PermissionGuard requiredPermission="app.add_followup"><Followup /></PermissionGuard>} />
                <Route path="webhook" element={<PermissionGuard requiredPermission="app.add_webhook"><FeatureGate feature="webhooks"><WebhookList /></FeatureGate></PermissionGuard>} />
                <Route path="webhook/:id" element={<PermissionGuard requiredPermission="app.add_webhook"><FeatureGate feature="webhooks"><WebhookDetail /></FeatureGate></PermissionGuard>} />
                <Route path="users" element={<PermissionGuard requiredPermission="auth.add_user"><Users /></PermissionGuard>} />
                <Route path="users/:id" element={<PermissionGuard requiredPermission="auth.add_user"><UserDetail /></PermissionGuard>} />
                <Route path="settings" element={<PermissionGuard requiredPermission="auth.add_user"><Settings /></PermissionGuard>} />
                <Route path="intelligence" element={<PermissionGuard requiredPermission="app.view_aiconversation"><FeatureGate feature="ai"><ChettAI /></FeatureGate></PermissionGuard>} />
                <Route path="chett-ai" element={<Navigate to="/intelligence" replace />} />
                <Route path="intelligence/credits" element={<PermissionGuard requiredPermission="app.add_aicredittopup"><FeatureGate feature="ai"><CreditsAdmin /></FeatureGate></PermissionGuard>} />
                <Route path="intelligence/knowledge" element={<PermissionGuard requiredPermission="app.add_knowledgedocument"><FeatureGate feature="knowledge_base"><KnowledgeBase /></FeatureGate></PermissionGuard>} />
                <Route path="audit-log" element={<PermissionGuard requiredPermission="auth.add_user"><FeatureGate feature="audit_trail"><AuditLog /></FeatureGate></PermissionGuard>} />
                <Route path="chat" element={<FeatureGate feature="chat"><Chat /></FeatureGate>} />
                <Route path="task" element={<PermissionGuard requiredPermission="app.view_task"><FeatureGate feature="tasks"><Tasks /></FeatureGate></PermissionGuard>} />
                <Route path="email-template" element={<PermissionGuard requiredPermission="app.view_emailtemplate"><FeatureGate feature="email_campaigns"><EmailTemplates /></FeatureGate></PermissionGuard>} />
                <Route path="campaign" element={<PermissionGuard requiredPermission="app.view_campaign"><FeatureGate feature="email_campaigns"><CampaignList /></FeatureGate></PermissionGuard>} />
                <Route path="call-template" element={<PermissionGuard requiredPermission="app.view_calltemplate"><FeatureGate feature="ai_calling"><CallTemplates /></FeatureGate></PermissionGuard>} />
                <Route path="call-campaign" element={<PermissionGuard requiredPermission="app.view_callcampaign"><FeatureGate feature="ai_calling"><CallCampaignList /></FeatureGate></PermissionGuard>} />
                <Route path="team" element={<PermissionGuard requiredPermission="app.view_team"><FeatureGate feature="teams"><Teams /></FeatureGate></PermissionGuard>} />
                <Route path="team/:id" element={<PermissionGuard requiredPermission="app.view_team"><FeatureGate feature="teams"><TeamDetail /></FeatureGate></PermissionGuard>} />
                <Route path="period" element={<PermissionGuard requiredPermission="app.view_period"><FeatureGate feature="goals"><Periods /></FeatureGate></PermissionGuard>} />
                <Route path="indicator" element={<PermissionGuard requiredPermission="app.view_indicator"><FeatureGate feature="goals"><Indicators /></FeatureGate></PermissionGuard>} />
                <Route path="indicator/:id" element={<PermissionGuard requiredPermission="app.add_indicator"><FeatureGate feature="goals"><IndicatorDetail /></FeatureGate></PermissionGuard>} />
                <Route path="goal" element={<PermissionGuard requiredPermission="app.view_goal"><FeatureGate feature="goals"><Goals /></FeatureGate></PermissionGuard>} />
                <Route path="event" element={<PermissionGuard requiredPermission="app.view_event"><FeatureGate feature="events"><Events /></FeatureGate></PermissionGuard>} />
                <Route path="event/new" element={<PermissionGuard requiredPermission="app.add_event"><FeatureGate feature="events"><EventCreate /></FeatureGate></PermissionGuard>} />
                <Route path="event/:id" element={<PermissionGuard requiredPermission="app.view_event"><FeatureGate feature="events"><EventDetail /></FeatureGate></PermissionGuard>} />
                <Route path="my-info" element={<MyInfo />} />
                <Route path="education" element={<Education />} />
                <Route path="integrations" element={<PermissionGuard requireSuperuser><Integrations /></PermissionGuard>} />
                <Route path="lead-reassignment" element={<PermissionGuard requireSuperuser><LeadReassignment /></PermissionGuard>} />
            </Route>

            {/* Protected Documentation Routes */}
            <Route path="/apidocs" element={<LoginValidate><ApiGuide /></LoginValidate>} />
            <Route path="/faq" element={<LoginValidate><Faq /></LoginValidate>} />

            {/* default routes */}
            <Route path="*" element={<NotFound />} />
        </Routes >
    )
}
