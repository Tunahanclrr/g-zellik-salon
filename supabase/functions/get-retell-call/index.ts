// Supabase Edge Function: get-retell-call
// Fetches a Retell AI call detail (transcript, recording, etc.) by call_id.
// The Retell API key is stored ONLY as a Supabase secret (RETELL_API_KEY).
// Frontend never sees the API key.

import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const RETELL_API_KEY = Deno.env.get('RETELL_API_KEY') || '';
const RETELL_API_BASE = 'https://api.retellai.com';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const { call_id } = body;

    if (!call_id || typeof call_id !== 'string' || call_id.trim() === '') {
      return new Response(JSON.stringify({ error: 'call_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!RETELL_API_KEY) {
      console.error('RETELL_API_KEY secret is not configured.');
      return new Response(JSON.stringify({ error: 'Retell API key not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify the call_id exists in the complaints table (defense in depth)
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: complaint, error: complaintError } = await supabase
      .from('complaints')
      .select('id, retell_call_id')
      .eq('retell_call_id', call_id)
      .maybeSingle();

    if (complaintError) {
      console.error('Error verifying complaint:', complaintError);
      return new Response(JSON.stringify({ error: 'Failed to verify complaint' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!complaint) {
      return new Response(JSON.stringify({ error: 'Call not found for this complaint' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch call detail from Retell API
    const retellResponse = await fetch(`${RETELL_API_BASE}/v2/get-call/${encodeURIComponent(call_id)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${RETELL_API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    if (!retellResponse.ok) {
      const errorText = await retellResponse.text();
      console.error('Retell API error:', retellResponse.status, errorText);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch call from Retell' }),
        {
          status: retellResponse.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const callData = await retellResponse.json();

    // Return only the fields we need (transcript, recording, metadata)
    return new Response(
      JSON.stringify({
        call_id: callData.call_id,
        transcript: callData.transcript || [],
        recording_url: callData.recording_url || null,
        call_status: callData.call_status || null,
        start_timestamp: callData.start_timestamp || null,
        end_timestamp: callData.end_timestamp || null,
        duration_ms: callData.duration_ms || null,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in get-retell-call:', error);
    return new Response(JSON.stringify({ error: error.message || 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});