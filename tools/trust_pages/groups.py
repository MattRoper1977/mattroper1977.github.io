"""The plain-English groups for things the site keeps in a browser.

One list, used twice: measure.py counts the published item names into these
groups, and build.py writes the same patterns into the storage page so its
meter sorts what it finds in the visitor's own browser the same way.
Order matters: the first pattern that fits wins. Anything that fits none is
shown as "Other things saved by lessons and tools".
"""

GROUPS = [
    ('look', 'How pages look',
     'Your reading background, text size, calm or quiet view, and which help panels are open.',
     'No. These are settings, not information about a person.',
     [r'(_calm|_theme|Theme_v1|Collapsed_v1|_light|_dusk|_still|_kb)$',
      r'^mbm_(reading_theme|guide_v1|primary_read|hover_tips_v1|audience_view|tools_theme_v1|splash_)',
      r'^mbm\.save\.probe$', r'^llproPupilMode$', r'^mbm-bknag-hidden$']),
    ('names', 'Class lists in lesson name pickers',
     'First names or initials typed into a lesson so its name picker or team scoreboard can use them.',
     'Yes. Names and initials are personal data. Keep them to a staff sign-in and clear them from shared computers.',
     [r'^(mbm_cc_v1|ps_coldcall_roster|progress_class_roster|roster2)$', r'^(cc_pupils_|coldCall_|teamScores_)',
      r'(_pupils|_class)$']),
    ('records', 'Teacher record tools',
     'Registers, marks, plans, evidence notes and class settings kept by the staff tools.',
     'Yes. These can hold names, initials and notes about pupils. Staff computers only.',
     [r'^mbm_(awards_tracker|catchup_tracker|class_record|cohort_snap_|coverage_absences|iedp_plan|missed_last_week|'
      r'paperwork|practical_log|pupil_key|pupil_profile|reg_attendance|reg_pauses|tomorrow_folder|try_sheets|'
      r'txn_journal|active_term_map|award_redact_words|local_pronouns|local_ai_keys|first_run_seen|cr_tab|'
      r'ai_bridge_session|sync_pass_session|gdrive_|ms_)',
      r'^(eb_|aaes_state)', r'^(seating|rubrics|toolkit|nownext)$', r'^MBM_MAKER_CLASS']),
    ('made', 'Work made in the tools',
     'Drawings, boards, quiz sets, music, pages, mind maps and other work made in a tool and left to carry on later.',
     'Sometimes. It is whatever was typed or drawn, so it can include a name if someone wrote one.',
     [r'^(comic_|web_|music2_state|graph_state|msg_state|matt_whiteboard_|mbm_choreo|mbm_master_portfolio|'
      r'mbm_enzyme|mbm_ohms|mbm_orbit|mbm_wave|MBM_MAKER_HUB|typing_lvl|craft_done)',
      r'^(mindmap|quizdecks|wframes)$']),
    ('lessons', 'Answers and progress in lessons',
     'Answers typed into a lesson page, which steps are done, and practice scores, so a refresh does not lose them.',
     'Sometimes. Answers belong to whoever typed them. Pages that ask for a name say so.',
     [r'^(mbm_tt_|tt_tracker|ps_|mbm:|stbuild\.session\.|mbm_lesson_|virtualLab_|careers-cv-|l2b_|vir_|le_)']),
    ('finding', 'Finding your way back',
     'Lessons you saved or opened lately on this computer, so the site can show them again. Search words are never kept.',
     'No. A list of page addresses, kept only here.',
     [r'^mbm_recent_items_v1$', r'^mbm\.lesson\.(saved|recent)\.v1$', r'^progressLessonHub(Favs|Recent)_v1$']),
    ('account', 'Adult account and choices',
     'For adults who chose to sign in: the sign-in ticket for this browser. For everyone: your yes or no to optional statistics.',
     'Yes, if you signed in. Signing out removes the ticket.',
     [r'^sb-', r'^mbm_(cloud_identity_v1|usage_choice_v1|legacy_profile_migrated_v1|users|session|counted)$']),
]
OTHER = ('other', 'Other things saved by lessons and tools',
         'Items this page does not recognise by name. Most come from older lesson pages.',
         'Treat as possibly personal until you know what it is.')
