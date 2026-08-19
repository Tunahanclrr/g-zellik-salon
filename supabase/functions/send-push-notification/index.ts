// Supabase Edge Function: send-push-notification
// Sends web push notifications to all subscribed users
// Called by the database trigger via pg_net

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// VAPID keys - set these in Supabase Edge Function secrets
// Generate with: npx web-push generate-vapid-keys
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') || '';
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') || '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com';

// Supabase client with service role
const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Only allow POST
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    // Parse request body
    const body = await req.json();
    const { title, body: messageBody, url, notificationId } = body;

    if (!title || !messageBody) {
      return new Response(JSON.stringify({ error: 'title and body are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate VAPID keys are configured
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
      console.error('VAPID keys not configured. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY secrets.');
      return new Response(JSON.stringify({ error: 'VAPID keys not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Configure web-push
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

    // Create Supabase client
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get all push subscriptions
    const { data: subscriptions, error: subError } = await supabase
      .from('push_subscriptions')
      .select('*');

    if (subError) {
      console.error('Error fetching subscriptions:', subError);
      return new Response(JSON.stringify({ error: 'Failed to fetch subscriptions' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(JSON.stringify({ sent: 0, message: 'No subscriptions found' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Build notification payload
    const payload = JSON.stringify({
      title,
      body: messageBody,
      url: url || '/',
      notificationId: notificationId || null,
    });

    // An endpoint must receive at most one copy even if a historical data
    // issue created duplicate rows.
    const uniqueSubscriptions = [...new Map(
      subscriptions.map((subscription) => [subscription.endpoint, subscription])
    ).values()];

    // Send push to all subscriptions
    const results = await Promise.allSettled(
      uniqueSubscriptions.map(async (sub) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        try {
          await webpush.sendNotification(pushSubscription, payload, {
            TTL: 60 * 60 * 24,
            urgency: 'high',
          });
          return { endpoint: sub.endpoint, status: 'sent' };
        } catch (err) {
          // If subscription is invalid/expired, delete it
          if (err.statusCode === 404 || err.statusCode === 410) {
            await supabase.from('push_subscriptions').delete().eq('id', sub.id);
            return { endpoint: sub.endpoint, status: 'deleted' };
          }
          console.error('Push delivery failed', {
            statusCode: err.statusCode || null,
            message: err.message || 'Unknown push error',
          });
          return {
            endpoint: sub.endpoint,
            status: 'failed',
            statusCode: err.statusCode || null,
          };
        }
      })
    );

    const sent = results.filter((r) => r.status === 'fulfilled' && r.value.status === 'sent').length;
    const deleted = results.filter((r) => r.status === 'fulfilled' && r.value.status === 'deleted').length;
    const failedResults = results.filter((r) => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.status === 'failed'));
    const failed = failedResults.length;
    const failureCodes = [...new Set(failedResults.map((result) => {
      if (result.status === 'rejected') return 'internal_error';
      return result.value.statusCode ? `push_${result.value.statusCode}` : 'push_error';
    }))];

    return new Response(
        JSON.stringify({ sent, deleted, failed, failureCodes, total: uniqueSubscriptions.length }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error sending push notification:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
