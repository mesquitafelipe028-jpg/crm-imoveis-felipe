CREATE FUNCTION public.delete_account_leads() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN DELETE FROM public.leads WHERE user_id = OLD.id; RETURN OLD; END; $$;
REVOKE EXECUTE ON FUNCTION public.delete_account_leads() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_account_leads() TO service_role;
CREATE TRIGGER crm_delete_account_leads AFTER DELETE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.delete_account_leads();