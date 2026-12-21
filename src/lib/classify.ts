/**
 * Classification rules, written once as SQL so filtering and counting happen in the database.
 * `t` is a jsonb expression holding a tag object (utm_*, pub_id, campaign_id, gclid, fbclid …)
 * or cart attributes (same keys).
 */
export function netCase(t: string): string {
  const src = `lower(coalesce(${t}->>'utm_source',''))`;
  const cmp = `lower(coalesce(${t}->>'utm_campaign',''))`;
  return `(case
    when ${t} is null then null
    when ${src} like 'vcommission%' or ${cmp} like 'trackier_12979%' or ${t}->>'campaign_id' = '12979' then 'VCommission'
    when ${src} like 'adsflourish%' or ${cmp} like 'trackier_993%' or ${t}->>'campaign_id' = '993' then 'AdsFlourish'
    when ${src} like '%couponsclouds%' or ${cmp} ~ '^campaign_name_(646|495|223)' then 'Analytics Cloud'
    when ${src} like '%arka%' then 'Arka Media'
    when ${src} = 'mma' then 'Anuroopi (MMA)'
    when ${src} like '%togethr%' then 'Togethr'
    when ${src} like '%nitro%' or ${cmp} like '%wcfntr%' or ${t} ? 'nx_click_id' then 'Nitro'
    when ${src} like '%icubeswire%' then 'Icubeswire'
    when ${src} ~ '^(udchalo|couponzguru|titanencircle|advantageclub|vantagecircle|prudent|prudentads|3dot14)' then initcap(${src})
    when ${t} ? 'bg_ref' then 'Bixgrow referral'
    when ${src} like '%adyogi%' or ${t} ? 'gclid' or ${t} ? 'gbraid' or ${t} ? 'wbraid' or ${t} ? 'msclkid'
      or ${src} ~ '^(google|adwords|youtube|bing)' then 'Google / Bing ads'
    when ${t} ? 'fbclid' or ${src} ~ '^(facebook|fb|ig|instagram|meta)' then 'Meta ads'
    when ${src} ~ '(webengage|whatsapp|bik|manifest|nector|sms|email|crm)' then 'Our CRM'
    when ${src} <> '' then 'Other: ' || ${src}
    when ${t} ? 'click_id' or ${t} ? 'tr_click_id' or ${t} ? 'pub_id' then 'Unnamed click ID'
    else null end)`;
}

/** Networks we pay (anything that is not our own ads, CRM or an unknown tag). */
export const OWN_SOURCES = ["Google / Bing ads", "Meta ads", "Our CRM", "Direct", "Organic search", "Social", "AI assistant", "Referral", "Internal", "Unknown"];

export function pubCase(t: string): string {
  return `coalesce(nullif(${t}->>'pub_id',''),
    substring(coalesce(${t}->>'utm_medium','') from 'affiliate_([0-9]+)_'),
    substring(coalesce(${t}->>'utm_campaign','') from 'trackier_993__([0-9]+)'))`;
}

export function landingCase(landing: string, tg: string, ref: string): string {
  const r = `lower(coalesce(substring(${ref} from '^https?://([^/:?#]+)'),''))`;
  return `(case
    when ${landing} is null then 'Unknown'
    when ${netCase(tg)} is not null then ${netCase(tg)}
    when coalesce(${ref},'') = '' then 'Direct'
    when ${r} ~ '(^|\\.)wonderchef\\.com$' then 'Internal'
    when ${r} ~ '(google|bing|yahoo|duckduckgo|ecosia)\\.' then 'Organic search'
    when ${r} ~ '(facebook|instagram|youtube|t\\.co$|twitter|linkedin|pinterest|reddit)' then 'Social'
    when ${r} ~ '(chatgpt|openai|perplexity|gemini|copilot|claude)' then 'AI assistant'
    else 'Referral' end)`;
}

export const INJECTOR_RX = `save-log|error-log|log-success|add_audience|track_event|permissions\\.js`;
export const CLICK_RX = `click_pixel|/click(\\.php)?\\?|o18a\\.com|offer18|tracktiksolu`;
