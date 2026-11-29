# locale-layout-gate

Close the German layout leak in the report shell: `localeShellCss` emits its
1,168 B German-only block for every non-English locale today, so the first
third locale would inherit German rules (including one unscoped narrow-screen
rule). The gate becomes German-only (`:lang(de)` semantics) and gains a
locale-CSS table test with a synthetic non-English, non-German locale. Internal
and latent: English and German report bytes stay identical, no catalog or copy
changes, and no third locale is added.
