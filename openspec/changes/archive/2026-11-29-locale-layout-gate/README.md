# locale-layout-gate

Close the German layout leak in the report shell: `localeShellCss` emits its
1,168 B German-only block for every non-English locale before this change, so
the first third locale would receive 1,168 B of dead German CSS plus one
unscoped declaration that already duplicates a global rule. The gate becomes
German-only (primary subtag `de`, the `:lang(de)` equivalent) and gains a
locale-CSS table test with a synthetic non-English, non-German locale. Internal
and latent: every shipped `en*` and `de*` report stays byte-identical, no
catalog or copy changes, and no third locale is added.
