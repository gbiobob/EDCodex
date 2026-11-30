/**
 * Default theme behaviour.
 *
 * Loaded after js/main.js. Everything here is specific to this theme's look;
 * site-wide behaviour (search, forms, dialogs, ships, stats...) stays in js/main.js.
 */
EDCodex.theme = {

  'init' : function() {
    EDCodex.theme.initColorMode();
    EDCodex.theme.initTimelineFade();
  },

  /**
   * Light / dark switch (links .theme[data-theme] in the top menu).
   * The choice is kept in local storage and in the "theme" cookie, which the
   * server reads to render <body class="light|dark">.
   */
  'initColorMode' : function() {

    if(!simpleStorage.canUse()) {
      $('.theme').hide();
      return;
    }

    // current mode = the one rendered by the server on <body> (from the "theme" cookie)
    var mode = null;
    $('.theme').each(function() {
      if($('body').hasClass($(this).attr('data-theme'))) mode = $(this).attr('data-theme');
    });

    $('.theme').each(function() {
      if($(this).attr('data-theme') == mode) $(this).hide();
      else $(this).show();
    });

    $('.theme').click(function() {
      var mode = $(this).attr('data-theme');
      simpleStorage.set('theme', mode);
      // only swap the color mode class, keep the other body classes
      $('.theme').each(function() { $('body').removeClass($(this).attr('data-theme')); });
      $('body').addClass(mode);
      $('meta[name="color-scheme"]').attr('content', mode);

      $('.theme').toggle();

      document.cookie = "theme="+mode+"; max-age=31536000";
    });

  },

  /**
   * Timeline: fade in the blocks as they scroll into view.
   */
  'initTimelineFade' : function() {

    var $items = $('.timeline .columns .columns');
    if(!$items.length) return;

    $items.each(function() {
      if(!EDCodex.theme.isElementVisible(this)) $(this).css('opacity',0.4);
    });

    $(window).scroll(function() {
      $items.each(function() {
        var bottom_of_object = $(this).offset().top + $(this).outerHeight();
        var bottom_of_window = $(window).scrollTop() + $(window).height();
        if(bottom_of_window > bottom_of_object) {
          $(this).animate({'opacity':'1'},500);
        }
      });
    });

  },

  'isElementVisible' : function(element) {
    var TopView = $(window).scrollTop();
    var BotView = TopView + $(window).height();
    var TopElement = $(element).offset().top;
    var BotElement = TopElement + $(element).height();
    return ((BotElement <= BotView) && (TopElement >= TopView));
  }

};
