// Retell custom function: create_complaint.
// This endpoint only creates a complaint record. It must never update or
// cancel a reservation.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { Retell } from 'npm:retell-sdk@4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retell-signature',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const retellApiKey = Deno.env.get('RETELL_API_KEY');

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizePhone(value: unknown) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('90')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function getParams(body: Record<string, unknown>) {
  const candidate = body.args ?? body.parameters ?? body.arguments ?? body;
  if (typeof candidate === 'string') {
    try { return JSON.parse(candidate); } catch { return {}; }
  }
  return candidate && typeof candidate === 'object' ? candidate as Record<string, unknown> : {};
}

function normalizeCategory(value: unknown) {
  const category = String(value ?? '').trim().toLocaleLowerCase('tr-TR');
  const aliases: Record<string, string> = {
    hizmet: 'hizmet_kalitesi',
    hizmet_kalitesi: 'hizmet_kalitesi',
    personel: 'personel',
    randevu: 'randevu',
    ucret: 'fiyat',
    fiyat: 'fiyat',
    hijyen: 'hijyen',
    urun: 'urun',
    genel: 'diger',
    diger: 'diger',
  };
  return aliases[category] ?? 'diger';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ success: false, message: 'Sadece POST desteklenir.' }, 405);

  const rawBody = await req.text();
  if (retellApiKey) {
    const signature = req.headers.get('x-retell-signature');
    if (!signature || !Retell.verify(rawBody, retellApiKey, signature)) {
      return json({ success: false, message: 'Geçersiz Retell imzası.' }, 401);
    }
  }

  try {
    const params = getParams(JSON.parse(rawBody));
    const phone = String(params.phone ?? params.phone_number ?? params.customer_phone ?? '');
    const complaint = String(params.complaint ?? params.description ?? params.message ?? params.complaint_text ?? '').trim();
    const category = normalizeCategory(params.category ?? 'randevu');
    const severity = String(params.severity ?? 'medium');
    const callId = String(params.call_id ?? params.retell_call_id ?? '').trim() || null;

    if (normalizePhone(phone).length < 10 || !complaint) {
      return json({ success: false, message: 'Şikâyet kaydı için phone ve complaint zorunludur.' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );
    const { data: customer } = await supabase
      .from('customers')
      .select('id')
      .eq('phone_normalized', normalizePhone(phone))
      .maybeSingle();
    if (!customer) return json({ success: false, message: 'Bu telefon numarasıyla kayıtlı müşteri bulunamadı.' }, 404);

    // Retell can retry a completed tool call. Do not create a second complaint
    // for the same call, and never use a retry as a reason to touch a reservation.
    if (callId) {
      const { data: existing } = await supabase
        .from('complaints')
        .select('id, created_at')
        .eq('retell_call_id', callId)
        .maybeSingle();
      if (existing) {
        return json({
          success: true,
          action: 'complaint_created',
          complaint_id: existing.id,
          already_exists: true,
          message: 'Şikâyet kaydı zaten oluşturulmuştu. Randevuya işlem uygulanmadı.',
        });
      }
    }

    const reservationId = String(params.reservation_id ?? '').trim() || null;
    let staffId = String(params.staff_id ?? '').trim() || null;
    const serviceId = String(params.service_id ?? '').trim() || null;
    if (reservationId) {
      const { data: reservation } = await supabase
        .from('reservations')
        .select('staff_id')
        .eq('id', reservationId)
        .eq('customer_id', customer.id)
        .maybeSingle();
      if (!reservation) return json({ success: false, message: 'Randevu bulunamadı.' }, 404);
      staffId ||= reservation.staff_id;
    }

    const { data: saved, error } = await supabase
      .from('complaints')
      .insert({
        customer_id: customer.id,
        staff_id: staffId,
        service_id: serviceId,
        complaint,
        category,
        severity,
        status: 'pending',
        retell_call_id: callId,
      })
      .select('id, created_at')
      .single();
    if (error) throw error;

    return json({
      success: true,
      action: 'complaint_created',
      complaint_id: saved.id,
      created_at: saved.created_at,
      message: 'Şikâyet kaydı oluşturuldu. Randevuya işlem uygulanmadı.',
    });
  } catch (error) {
    console.error('create-complaint failed:', error);
    return json({ success: false, message: 'Şikâyet kaydı oluşturulamadı.' }, 500);
  }
});
