/**
 * Telemetry Index theme behaviour.
 *
 * Loaded after js/main.js. Contains only theme-specific UI logic;
 * site-wide behaviour lives in js/main.js.
 */
EDCodex.theme = {

  'init' : function() {
    EDCodex.theme.initColorMode();
    EDCodex.theme.initTimelineFade();
  },

  /**
   * Three-mode color scheme switch (system / light / dark).
   * Persists the selected mode only in the "theme" cookie so the server
   * and client stay on a single source of truth.
   */
  'initColorMode' : function() {
    var $links = $('.theme[data-theme]');
    if (!$links.length) return;

    var modes = [];
    $links.each(function() {
      var m = $(this).attr('data-theme');
      if (m) modes.push(m);
    });

    function syncMeta(mode) {
      var meta = document.querySelector('meta[name="color-scheme"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'color-scheme';
        document.head.appendChild(meta);
      }
      meta.content = (mode === 'light' || mode === 'dark') ? mode : 'light dark';
    }

    function applyMode(mode, persist) {
      if (!mode) mode = modes[0] || 'system';

      for (var i = 0; i < modes.length; i++) {
        $('body').removeClass(modes[i]);
      }
      $('body').addClass(mode);
      syncMeta(mode);

      $links.each(function() {
        var isCurrent = ($(this).attr('data-theme') === mode);
        $(this)
          .toggleClass('is-active', isCurrent)
          .attr('aria-pressed', isCurrent ? 'true' : 'false');
      });

      if (persist) {
        document.cookie = 'theme=' + mode + '; max-age=31536000';
      }
    }

    // Detect mode rendered server-side on <body>
    var initialMode = modes[0] || 'system';
    for (var i = 0; i < modes.length; i++) {
      if ($('body').hasClass(modes[i])) {
        initialMode = modes[i];
        break;
      }
    }

    $links.attr({
      'role': 'button',
      'tabindex': '0'
    });

    applyMode(initialMode, false);

    $links.off('click.telemetryTheme keydown.telemetryTheme')
      .on('click.telemetryTheme', function(e) {
        e.preventDefault();
        var nextMode = $(this).attr('data-theme');
        if (nextMode) applyMode(nextMode, true);
      })
      .on('keydown.telemetryTheme', function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          $(this).trigger('click');
        }
      });
  },

  /**
   * Timeline: gently reveal blocks as they scroll into view (respects reduced motion).
   */
  'initTimelineFade' : function() {
    var $items = $('.timeline .columns .columns');
    if (!$items.length) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    $items.each(function() {
      if (!EDCodex.theme.isElementVisible(this)) $(this).css('opacity', 0.4);
    });

    $(window).on('scroll.telemetryTimeline', function() {
      var bottomOfWindow = $(window).scrollTop() + $(window).height();
      $items.each(function() {
        var bottomOfObject = $(this).offset().top + $(this).outerHeight();
        if (bottomOfWindow > bottomOfObject && parseFloat($(this).css('opacity')) < 1) {
          $(this).stop(true).animate({ 'opacity': '1' }, 350);
        }
      });
    });
  },

  'isElementVisible' : function(element) {
    var topView = $(window).scrollTop();
    var botView = topView + $(window).height();
    var topElement = $(element).offset().top;
    var botElement = topElement + $(element).height();
    return (botElement <= botView) && (topElement >= topView);
  }

};
