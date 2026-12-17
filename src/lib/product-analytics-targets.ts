/** Fixed, privacy-safe action labels. Never put visible text, field values, names or record IDs here. */
export const PRODUCT_ANALYTICS_TARGETS = [
  "button", "link", "signup_form", "login_form", "booking_form", "profile_form", "companion_profile_form", "search_form", "message_form",
  "signup_continue", "login_submit", "home_find_friends", "home_become_companion", "home_search", "home_activity",
  "companion_card", "companion_book", "booking_activity", "booking_time", "booking_place", "booking_back", "booking_next", "booking_submit",
  "notification_enable", "notification_disable", "install_app", "install_dismiss",
  "nav_discover", "nav_messages", "nav_bookings", "nav_safety", "nav_profile", "nav_browse", "nav_signup",
  "chat_send", "meeting_checkin", "meeting_end", "other",
  "home_logo", "nav_earn", "nav_dashboard", "nav_messages_top", "nav_safety_top", "nav_profile_top", "nav_login", "nav_logout",
  "companion_filter_all", "companion_filter_group", "companion_filter_activity", "companion_filter_apply", "companion_filter_clear", "companion_filters_toggle",
  "companion_filter_area", "companion_filter_language", "companion_filter_age", "companion_filter_price", "companion_filter_today", "companion_filter_women",
  "companion_sort_recommended", "companion_sort_price", "companion_sort_rating", "companion_sort_new", "companion_sort_match",
  "companion_grid_view", "companion_focus_view", "companion_focus_back", "companion_focus_next", "person_tile",
  "booking_day", "booking_time_choice", "booking_hour_decrease", "booking_hour_increase", "booking_google_maps", "booking_place_pick",
  "booking_map_search", "booking_map_result", "booking_map_my_location", "booking_map_use_link", "booking_preview_continue", "booking_preview_login", "booking_guest_toggle",
  "chat_quick_reply", "chat_send_anyway", "chat_edit_message", "message_open_conversation", "message_view_profile", "message_book_companion",
  "dashboard_pause_bookings", "dashboard_resume_bookings", "dashboard_confirm_times", "dashboard_save_times", "dashboard_save_boundaries", "dashboard_earnings",
  "profile_view_public", "profile_verify", "profile_upload_photo", "profile_remove_photo", "profile_save", "profile_logout", "profile_delete_request", "profile_install_app", "password_reveal", "dashboard_max_hours_select",
  "favorite_toggle", "message_companion", "message_companion_mobile", "signup_role_customer", "signup_role_companion", "home_preferences", "home_for_you_toggle", "home_edit_preferences", "home_request_companion", "home_show_all", "home_steps_more", "home_earn", "block_person",
  "companion_experience", "concierge_request", "place_submit", "signup_have_account", "login_forgot_password", "language_english", "language_amharic",
  "filter_area_select", "filter_language_select", "filter_age_select", "filter_today_toggle", "filter_women_toggle",
  "activity_coffee", "activity_food", "activity_guide", "activity_museum", "activity_shopping", "activity_event", "activity_festival", "activity_cinema", "activity_activity", "activity_fitness", "activity_games", "activity_photo", "activity_conversation", "activity_study", "activity_skill", "activity_tech", "activity_newcomer", "activity_airport", "activity_clinic", "activity_errands", "activity_elder",
  "group_social", "group_explore", "group_learn", "group_active", "group_care",
  "link_home", "link_signup", "link_signup_code", "link_login", "link_forgot_password", "link_reset_password", "link_preferences", "link_companions", "link_companion_profile", "link_become_companion", "link_verify", "link_verification", "link_booking", "link_messages", "link_conversation", "link_dashboard", "link_dashboard_earnings", "link_profile", "link_how_it_works", "link_experiences", "link_safety", "link_request", "link_earn", "link_about", "link_about_the_job", "link_contact", "link_terms", "link_privacy", "link_places", "link_photo", "link_other",
] as const;

export type ProductAnalyticsTarget = (typeof PRODUCT_ANALYTICS_TARGETS)[number];
