-- Pilot client seed: LeadSoc (engineering services company)

insert into client_configs (client_name, what_we_sell, icp, qualification_thresholds, strategic_account_exceptions, branding)
values (
  'LeadSoc',
  'End-to-end engineering solutions across VLSI, Embedded Systems, Software, and Cloud',
  jsonb_build_object(
    'industry', 'Industrial Manufacturing, Engineering, Automotive OEM',
    'revenue_band', '₹25Cr+',
    'geography', 'India, United States',
    'target_personas', jsonb_build_array('Engineering Head', 'Operations Head', 'Founder'),
    'relevant_problems', jsonb_build_array('Lack of expert engineering staff', 'Urgent delivery / design bandwidth shortage'),
    'minimum_opportunity_size', '₹50L'
  ),
  jsonb_build_object(
    'priority_qualified', 80,
    'qualified', 65,
    'nurture_investigate', 45,
    'hold', 25,
    'minimum_research_relevance_to_qualify', 0
  ),
  '[]'::jsonb,
  jsonb_build_object('logo_url', '', 'primary_color', '#0F172A')
);
