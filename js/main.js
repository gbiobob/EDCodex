/**
 * Light-dismiss fallback for <dialog closedby="any"> when closedBy is unsupported.
 * Requires both pointerdown and pointerup outside the dialog box so dragging text
 * onto the backdrop does not close it.
 */
function attachDialogLightDismiss(dialog) {
  if (!dialog || ('closedBy' in HTMLDialogElement.prototype)) return;
  if (dialog.dataset.lightDismissBound) return;
  dialog.dataset.lightDismissBound = '1';

  function isOutside(e) {
    var r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  }

  var pressedOutside = false;
  dialog.addEventListener('pointerdown', function(e) {
    pressedOutside = isOutside(e);
  });
  dialog.addEventListener('pointerup', function(e) {
    if (pressedOutside && isOutside(e)) {
      dialog.close();
    }
    pressedOutside = false;
  });
}


jQuery(function() {
 EDCodex.initPage();
 autocompleteSearch('.search input');
});

/**
* EDCodex
*/
var EDCodex = {

  'fullDetails' : true,

  'sortShips' : null,
  'sortShipsAsc' : false,

  'config' : { },

  /**
   * Theme hook: a theme's theme.js may replace this object.
   * init() is called once on DOM ready, before page specific inits.
   */
  'theme' : { 'init' : function() {} },


  /**
   * Fulltext Search
   */
  'pagination' : function(el) {

    var nbByPage = 8;
    var size = $(el).children('li').length;
    if(size<=nbByPage) return;

    var nbPages = Math.ceil(size / nbByPage);

    var nb = 0;
    $(el).children('li').each(function() {
      var pos = Math.floor(nb/nbByPage)+1;

      $(this).addClass('p_'+pos);

      nb++;
    });

    $(el).after('<div class="pager"></div>');
    for (var i = 1; i <= nbPages; i++) {
      $('<a/>', {
          'class':(i==1 ? 'selected' : ''),
          'data-page': i,
          'html': i
        }).appendTo(el+" + .pager")
        .click(function () {
          $(el).children('li').hide(200);
          $(el).children('li.p_'+$(this).data('page')).show(400);
          $(el+" + .pager a").removeClass('selected');
          $(this).addClass('selected');
        });
    };

    $(el).children('li').hide();
    $(el).children('li.p_1').show();


    var height = $(el).height();
    $(el).css('min-height',height+'px');
  },

  /**
   * Fulltext Search
   */
  'textSearch' : function() {
    $('#fullSearch').submit(function(e){
      e.preventDefault();

      history.pushState({key : 'value'}, 'alt', '?m=search');

      $('#main').html('<div id="loader">'+svgLoader+'</div>');

      var valSearch = $('#searchTxt').val();
      $('body').attr('id','page_search');
      $('#menu-1 .selected').removeClass('selected');
      $('.ui-autocomplete').hide();

      $.ajax({
        type: "POST",
        url: "?m=search&render=json",
        data: $('#fullSearch').serialize(),
        dataType: 'json',
        success: function(data) {
          EDCodex.parseList(data, '#main');
          // the search text is user input: insert it as text, never as HTML
          var $title = $('<h1/>', { 'html': data.title + ' : ' });
          $('<em/>').text('"' + valSearch + '"').appendTo($title);
          $title.prependTo('#main');
        }
      });
    });
  },

  /**
   * Initial page launch
   */
  'initPage' : function() {

    var menu = $('body').attr('id');
    var page = $('body').attr('data-page');


    //-- Theme specific behaviour (template/<theme>/theme.js)
    if (EDCodex.theme && typeof EDCodex.theme.init === 'function') EDCodex.theme.init();

    //-- Manage fulltext search
    EDCodex.textSearch();

    //-- Keyboard shortcut (Ctrl+K / Cmd+K / '/') for quick search
    EDCodex.initQuickSearchShortcut();

    //-- Init dropdown menu & accessible nav/toolbar menus
    EDCodex.initDropdownNav();
    EDCodex.initAccessibleMenus();
    EDCodex.enhanceHelpTooltips();

    //--


    initRemove(false);
    initDialog();

    /* Toggle view more revision for an entry */
    $('#view_more').click(function() {
      $(this).parent().hide();
      $('.revisions .old').show();
    });

    EDCodex.initEntry();

    /* Special func by page / menu */
    if(page=='new') EDCodex.initForm();
    if(page=='edit') EDCodex.initForm();
    if(page=='access') EDCodex.initFormAccess();
    if(menu=='page_stats') EDCodex.initStats();
    if(menu=='page_live')  EDCodex.edLive();

    if(page=='ships') EDCodex.edShips();
    if(page=='sign')  EDCodex.edSign();



    /* Admin */
    if(menu=='page_admin') EDCodex.initAdmin();
  },

  /**
   * Keyboard shortcut (Ctrl+K / Cmd+K or '/') to focus #searchTxt
   */
  'initQuickSearchShortcut' : function() {
    var $input = $('#searchTxt');
    if (!$input.length) return;
    $input.attr('aria-label', $input.attr('placeholder') || 'Search entries');

    $(document).on('keydown.edcodexSearch', function(e) {
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      var isEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $input.trigger('focus').trigger('select');
      } else if (!isEditable && e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        $input.trigger('focus').trigger('select');
      }
    });
  },

  /**
   * Copy [data-help] text to title and aria-label on category icons
   */
  'enhanceHelpTooltips' : function() {
    $('[data-help]').each(function() {
      var text = $(this).attr('data-help');
      if (text) {
        if (!$(this).attr('title')) $(this).attr('title', text);
        if (!$(this).attr('aria-label')) $(this).attr('aria-label', text);
      }
    });
  },

  /**
   * Click and keyboard toggle for #menu-1 submenus and .toolbar Options
   */
  'initAccessibleMenus' : function() {
    var $containers = $('#menu-1 li:has(> ul), .toolbar > li:has(> ul)');

    $containers.each(function() {
      var $li = $(this);
      var $trigger = $li.children('a').first();
      if (!$trigger.length) return;

      $trigger.attr({
        'aria-haspopup': 'true',
        'aria-expanded': 'false'
      });
      if (!$trigger.attr('href')) {
        $trigger.attr('tabindex', '0').attr('role', 'button');
      }

      $trigger.off('click.edcodexMenu keydown.edcodexMenu').on('click.edcodexMenu', function(e) {
        var href = $trigger.attr('href');
        if (!href || href === '#' || $trigger.hasClass('childs')) {
          e.preventDefault();
          var willOpen = !$li.hasClass('is-open');
          $containers.removeClass('is-open').children('a').attr('aria-expanded', 'false');
          if (willOpen) {
            $li.addClass('is-open');
            $trigger.attr('aria-expanded', 'true');
          }
        }
      }).on('keydown.edcodexMenu', function(e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
          if (!$trigger.attr('href') || $trigger.attr('href') === '#' || $trigger.hasClass('childs') || e.key === 'ArrowDown') {
            e.preventDefault();
            $containers.removeClass('is-open').children('a').attr('aria-expanded', 'false');
            $li.addClass('is-open');
            $trigger.attr('aria-expanded', 'true');
            $li.children('ul').find('a').first().trigger('focus');
          }
        }
      });
    });

    $(document).off('click.edcodexMenuClose keydown.edcodexMenuClose')
      .on('click.edcodexMenuClose', function(e) {
        if (!$(e.target).closest('#menu-1 li:has(> ul), .toolbar > li:has(> ul), .dropmenu').length) {
          $containers.removeClass('is-open').children('a').attr('aria-expanded', 'false');
          $('.dropmenu').removeClass('is-open').children('.item_sel').attr('aria-expanded', 'false');
        }
      })
      .on('keydown.edcodexMenuClose', function(e) {
        if (e.key === 'Escape') {
          var $openMenu = $('#menu-1 li.is-open, .toolbar > li.is-open, .dropmenu.is-open');
          if ($openMenu.length) {
            var $focusTarget = $openMenu.first().children('a').first();
            $openMenu.removeClass('is-open').children('a').attr('aria-expanded', 'false');
            $focusTarget.trigger('focus');
          }
        }
      });
  },

  /**
  * Inits for entry detail
  */

  'initEntry' : function() {
    $('.protect-link').click(function() {
      var link = $(this).attr('data-link');
      link = link.replace("-MLCODEX-", "@");
      if(link.indexOf("@") != -1) {
        $(this).after('<br><i class="fa fa-envelope"></i> '+link);
      } else {
        $(this).attr('href',link);
      }
      $(this).off( "click" );
    });

    var $galleryLinks = $('.images a');
    $galleryLinks.click(function(e) {
      e.preventDefault();
      var items = $galleryLinks.map(function() {
        var $img = $(this).find('img');
        return {
          src: $img.prop('src') || $(this).attr('href'),
          alt: $img.prop('alt') || $(this).siblings('.legend').text() || 'Screenshot'
        };
      }).get();
      var currentIndex = $galleryLinks.index(this);

      if (typeof HTMLDialogElement !== 'undefined') {
        openLightboxDialog(items, currentIndex);
        return;
      }

      // Fallback for browsers without <dialog>
      var item = items[currentIndex];
      $('#dialog').dialog({ modal: true, dialogClass: 'lightbox', maxWidth: 1000, width: 1200 });
      $('#dialog').empty()
        .append($('<img/>', { src: item.src, alt: item.alt }).css('max-height', $(window).height() - 100))
        .append($('<div class="caption"/>').text(item.alt));
      $('.ui-widget-overlay').off('click').on('click', function() { $('#dialog').dialog('close'); });
    });

    EDCodex.initEntryQuickLinks();
    EDCodex.initEntryShareTools();
  },

  /**
   * Validate that a URL uses an explicit http:// or https:// scheme.
   */
  'isHttpUrl' : function(value) {
    if (!value) return false;
    var trimmed = $.trim(String(value));
    return /^https?:\/\//i.test(trimmed);
  },

  /**
   * Copy text to clipboard with execCommand fallback, preserving focus and scroll.
   */
  'copyText' : function(text, onSuccess, onFallback) {
    function fallbackCopy() {
      var activeEl = document.activeElement;
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      try {
        ta.focus({ preventScroll: true });
      } catch (err) {
        ta.focus();
      }
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (err) {
        ok = false;
      }
      document.body.removeChild(ta);
      if (activeEl && typeof activeEl.focus === 'function') {
        try {
          activeEl.focus({ preventScroll: true });
        } catch (err) {
          activeEl.focus();
        }
      }
      if (ok) {
        if (onSuccess) onSuccess();
      } else if (onFallback) {
        onFallback(text);
      }
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function() {
        if (onSuccess) onSuccess();
      }, function() {
        fallbackCopy();
      });
    } else {
      fallbackCopy();
    }
  },

  /**
   * Surface primary entry links (Download, Source, Website, Discord, Docs)
   * above the fold while keeping the full Links section below intact.
   */
  'initEntryQuickLinks' : function() {
    var $entry = $('.entry').first();
    if (!$entry.length || $entry.find('.edcodex-quick-links').length) return;

    var $linksList = $entry.find('ul.links').first();
    var $mainCol = $entry.find('.columns.large-9, .columns.medium-8').first();
    if (!$linksList.length || !$mainCol.length) return;

    var buckets = {};
    var order = ['download', 'source', 'website', 'discord', 'docs'];

    $linksList.children('li').each(function() {
      var $li = $(this);
      var typeText = $.trim($li.children('span').first().text()).toLowerCase();
      var $a = $li.find('a[href]').first();
      if (!$a.length) return;

      var href = $.trim($a.attr('href') || '');
      if (!EDCodex.isHttpUrl(href)) return;

      var labelText = $.trim($a.text());
      var lowerLabel = labelText.toLowerCase();
      var lowerHref = href.toLowerCase();

      var key = null;
      var icon = 'fa-external-link';
      var btnLabel = labelText;

      if (typeText === 'download') {
        key = 'download';
        icon = 'fa-download';
        btnLabel = 'Download';
      } else if (typeText === 'source' || typeText === 'sources') {
        key = 'source';
        icon = 'fa-code-fork';
        btnLabel = 'Source';
      } else if (typeText === 'website') {
        key = 'website';
        icon = 'fa-globe';
        btnLabel = 'Website';
      } else if (
        typeText === 'discord' ||
        lowerHref.indexOf('discord.gg/') !== -1 ||
        lowerHref.indexOf('discord.com/invite/') !== -1 ||
        lowerHref.indexOf('discordapp.com/invite/') !== -1 ||
        lowerLabel === 'discord'
      ) {
        key = 'discord';
        icon = 'fa-comments';
        btnLabel = 'Discord';
      } else if (typeText === 'documentation' || typeText === 'wiki') {
        key = 'docs';
        icon = 'fa-book';
        btnLabel = typeText === 'wiki' ? 'Wiki' : 'Docs';
      }

      if (key && !buckets[key]) {
        buckets[key] = {
          key: key,
          href: href,
          icon: icon,
          label: btnLabel,
          title: labelText || btnLabel
        };
      }
    });

    var chosen = [];
    for (var i = 0; i < order.length; i++) {
      if (buckets[order[i]] && chosen.length < 4) {
        chosen.push(buckets[order[i]]);
      }
    }
    if (!chosen.length) return;

    var bar = document.createElement('div');
    bar.className = 'edcodex-quick-links';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Quick links');

    for (var j = 0; j < chosen.length; j++) {
      var item = chosen[j];
      var linkEl = document.createElement('a');
      linkEl.className = 'edcodex-quick-link' + (item.key === 'download' ? ' is-primary' : '');
      linkEl.href = item.href;
      linkEl.target = '_blank';
      linkEl.rel = 'noopener noreferrer';
      linkEl.title = item.title;

      var iconEl = document.createElement('i');
      iconEl.className = 'fa ' + item.icon + ' fa-fw';
      iconEl.setAttribute('aria-hidden', 'true');
      linkEl.appendChild(iconEl);
      linkEl.appendChild(document.createTextNode(' ' + item.label));

      bar.appendChild(linkEl);
    }

    var $firstContent = $mainCol.children('.content').first();
    if ($firstContent.length) {
      $firstContent.before(bar);
    } else {
      $mainCol.prepend(bar);
    }
  },

  /**
   * Add one-click Copy link and Copy BBCode actions beside #share_it on entry pages.
   */
  'initEntryShareTools' : function() {
    var $entry = $('.entry').first();
    var $shareList = $('#share_it');
    if (!$entry.length || !$shareList.length || $('.edcodex-share-actions').length) return;

    function safeBbUrl(raw) {
      return String(raw || '')
        .replace(/\[/g, '%5B')
        .replace(/\]/g, '%5D')
        .replace(/\s+/g, '%20');
    }

    function safeBbText(raw) {
      return String(raw || '').replace(/\[/g, '(').replace(/\]/g, ')');
    }

    function showFallbackText(title, text) {
      if (typeof openExportDialog === 'function') {
        openExportDialog(title, text);
      } else if (typeof window.prompt === 'function') {
        window.prompt(title, text);
      }
    }

    function buildBbCode() {
      var title = safeBbText($.trim($entry.find('h1[itemprop="name"], h1').first().text()) || document.title);
      var pageUrl = safeBbUrl(window.location.href);
      var shortDesc = safeBbText($.trim($entry.find('.content.pan').first().text()).replace(/\s+/g, ' '));
      if (shortDesc.length > 280) {
        shortDesc = shortDesc.slice(0, 277) + '...';
      }

      var hasDownload = false;
      var hasSource = false;
      var linkParts = [];
      $entry.find('ul.links > li').each(function() {
        var typeText = $.trim($(this).children('span').first().text()).toLowerCase();
        var href = $.trim($(this).find('a[href]').first().attr('href') || '');
        if (!EDCodex.isHttpUrl(href)) return;
        if (typeText === 'download' && !hasDownload) {
          hasDownload = true;
          linkParts.push('[url=' + safeBbUrl(href) + ']Download[/url]');
        } else if ((typeText === 'source' || typeText === 'sources') && !hasSource) {
          hasSource = true;
          linkParts.push('[url=' + safeBbUrl(href) + ']Source[/url]');
        }
      });
      linkParts.push('[url=' + pageUrl + ']EDCodex[/url]');

      var lines = ['[b][url=' + pageUrl + ']' + title + '[/url][/b]'];
      if (shortDesc) lines.push(shortDesc);
      lines.push(linkParts.join(' | '));
      return lines.join('\n');
    }

    function flashFeedback(btn, defaultLabel, copiedLabel) {
      var span = btn.querySelector('.edcodex-share-label');
      if (span) span.textContent = copiedLabel;
      btn.classList.add('is-copied');
      if (btn._edcodexTimer) clearTimeout(btn._edcodexTimer);
      btn._edcodexTimer = setTimeout(function() {
        if (span) span.textContent = defaultLabel;
        btn.classList.remove('is-copied');
      }, 1800);
    }

    function makeActionBtn(iconClass, labelText, onClick) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'edcodex-share-btn';

      var ic = document.createElement('i');
      ic.className = 'fa ' + iconClass + ' fa-fw';
      ic.setAttribute('aria-hidden', 'true');
      btn.appendChild(ic);

      var lbl = document.createElement('span');
      lbl.className = 'edcodex-share-label';
      lbl.textContent = labelText;
      btn.appendChild(lbl);

      btn.addEventListener('click', function() { onClick(btn); });
      return btn;
    }

    var wrap = document.createElement('div');
    wrap.className = 'edcodex-share-actions';

    var copyLinkBtn = makeActionBtn('fa-link', 'Copy link', function(btn) {
      var url = window.location.href;
      EDCodex.copyText(
        url,
        function() { flashFeedback(btn, 'Copy link', 'Copied!'); },
        function(text) { showFallbackText('Entry link', text); }
      );
    });

    var copyBbBtn = makeActionBtn('fa-code', 'Copy BBCode', function(btn) {
      var bbcode = buildBbCode();
      EDCodex.copyText(
        bbcode,
        function() { flashFeedback(btn, 'Copy BBCode', 'BBCode copied!'); },
        function(text) { showFallbackText('BBCode', text); }
      );
    });

    wrap.appendChild(copyLinkBtn);
    wrap.appendChild(copyBbBtn);
    $shareList.after(wrap);
  },

  /**
   * Live character counter for Short description (max 500 chars) on submit/edit forms.
   */
  'initShortDescCounter' : function() {
    var $ta = $('#entry_edit #short, #entry_edit textarea[name="tool[short]"], #entry_edit textarea[name="short_desc"], #entry_edit #short_desc, #entry_edit textarea[maxlength="500"]').first();
    if (!$ta.length || $ta.data('edcodexCounterBound')) return;
    $ta.data('edcodexCounterBound', true);

    var maxLen = parseInt($ta.attr('maxlength'), 10);
    if (!maxLen || isNaN(maxLen)) maxLen = 500;

    var counter = document.createElement('div');
    counter.className = 'edcodex-char-counter';
    $ta.after(counter);

    var lastState = 'ok';
    function update() {
      var len = ($ta.val() || '').length;
      var near = len >= Math.floor(maxLen * 0.9) && len <= maxLen;
      var over = len > maxLen;
      var nextState = over ? 'over' : (near ? 'near' : 'ok');

      counter.classList.toggle('is-near-limit', near);
      counter.classList.toggle('is-over-limit', over);
      if (nextState !== lastState && nextState !== 'ok') {
        counter.setAttribute('aria-live', 'polite');
      } else if (nextState === 'ok') {
        counter.removeAttribute('aria-live');
      }
      lastState = nextState;

      if (over) {
        counter.textContent = len + ' / ' + maxLen + ' (' + (len - maxLen) + ' over limit)';
      } else {
        counter.textContent = len + ' / ' + maxLen;
      }
    }

    $ta.on('input.edcodexCounter change.edcodexCounter', update);
    update();
  },

  /**
   * Dropdown navigation
   */
  'initDropdownNav' : function() {

    /*  Change view */

    if(simpleStorage.canUse()) {
      if(simpleStorage.get('lst_view') == 'reduced') {
        $('.fold,.tog_view').toggle();
        $('body').addClass('reduced');
      }
    }
    $('.tog_view').click(function() {

      $('.fold,.tog_view').toggle();
      $('body').toggleClass('reduced');
      EDCodex.fullDetails = Math.abs(EDCodex.fullDetails-1);

      if(simpleStorage.canUse()) {
        if($('body').hasClass('reduced')) simpleStorage.set('lst_view','reduced');
        else simpleStorage.set('lst_view','expanded');
      }
    });

    /* Build dropdown */

    $(".dropmenu .selected").each(function() {
      $(this).parent().parent().prev('.item_sel').html($(this).html());
      $(this).hide();
    });
    $(".dropmenu > .item_sel").each(function() {
      var $sel = $(this);
      var $menu = $sel.closest('.dropmenu');
      $sel.attr({
        'role': 'button',
        'tabindex': '0',
        'aria-haspopup': 'true',
        'aria-expanded': 'false'
      });

      $sel.off('click.edcodexDrop keydown.edcodexDrop').on('click.edcodexDrop', function(e) {
        e.preventDefault();
        var willOpen = !$menu.hasClass('is-open');
        $('.dropmenu').removeClass('is-open').children('.item_sel').attr('aria-expanded', 'false');
        if (willOpen) {
          $menu.addClass('is-open');
          $sel.attr('aria-expanded', 'true');
        }
      }).on('keydown.edcodexDrop', function(e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
          e.preventDefault();
          $('.dropmenu').removeClass('is-open').children('.item_sel').attr('aria-expanded', 'false');
          $menu.addClass('is-open');
          $sel.attr('aria-expanded', 'true');
          $menu.find('ul a:visible').first().trigger('focus');
        }
      });
    });
    $(".dropmenu ul a").each(function() {
      var url = $(this).attr('href');
      $(this).attr('href','#');

      $(this).click(function(e) {

        e.preventDefault();
        history.pushState({key : 'value'}, 'alt', url);

        $('#entries').html('<div id="loader">'+svgLoader+'</div>');
        $('.dropmenu ul').hide();

        $.ajax({
          type: 'GET',
          url: url+'&render=json',
          dataType: 'json',
          success: function(data) {
            EDCodex.parseList(data);

          }
        });
      });
    });


  },


  /**
   * Render entries list from JSON
   */
  /** Escape a value for insertion as HTML (keeps existing entities like &amp;) */
  'escHtml' : function (value) {
    if (value === undefined || value === null) return '';
    return String(value)
      .replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, '&amp;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  },

  /** Same rule as Core::url(): only http(s), mailto and relative URLs */
  'safeUrl' : function (value) {
    if (value === undefined || value === null) return '';
    var check = String(value).replace(/[\u0000- \u007F]+/g, '');
    var m = check.match(/^([a-z][a-z0-9+.-]*):/i);
    if (m && ['http', 'https', 'mailto'].indexOf(m[1].toLowerCase()) === -1) return '#';
    return EDCodex.escHtml(value);
  },

  'parseList' : function (data, target) {

    if(target == undefined) target = '#entries';

    $(target).empty();

    document.title = $('<textarea/>').html(data.title).text();

    $('h1').html(data.catname + ' (' + EDCodex.escHtml(data.nb) + ')');
    if (data.description == '') {
      $('#description').hide();
    } else {
      $('#description').show();
      $('#description').html( data.description );
    }
    // entry data comes from users: escape every value inserted as HTML
    var esc = EDCodex.escHtml, url = EDCodex.safeUrl;

    $(data.entries).each(function() {

      // reset for each entry, otherwise an entry without icons shows the previous entry's ones
      var htmlIcons = '';
      if(this.LIST_ICON != null) {
        var iconCats = this.LIST_ICON.split(",");
        htmlIcons = '<ul class="types">';
        $(iconCats).each(function() {
          var iconParams = this.split("#");
          htmlIcons += '  <li><i class="fa fa-' + esc(iconParams[1]) + ' fa-fw" data-help="' + esc(iconParams[0]) + '"></i></li>';
        });
        htmlIcons += '</ul>';
      }

      $('<div/>', {
          'class':'app',
          'html':

        '<div class="columns large-9 medium-9">'+

        (this.THUMB != undefined && this.THUMB != ''
          ? '<a class="thumb" href="' + url(this.URL) + '"><img src="'+url(this.THUMB)+'" /></a>'
          : ''
        )+


        '  <h2><a href="' + url(this.URL) + '">' +
        (this.IS_NEW ? '<span class="new">New</span> ' : '')+
        esc(this.TITLE) +
        '</a></h2>'+
        '  <p class="fold">' + esc(this.SUB_TITLE) + '</p>'+
        '  <p class="fold">' + this.SHORT_DESC + '</p>'+
        (this.LIST_CATS!=null ? '  <em class="fold">' + esc(this.LIST_CATS) + '</em>' : '') +

        '</div>'+
        '<div class="columns large-3 medium-3 detail">'+
        (htmlIcons!=undefined ? htmlIcons : '') +
        '  <div class="fold">' +
        (this.LIST_OWNERS!=null ? esc(this.LIST_OWNERS) : '') +
        '<br>Updated : ' + esc(this.DATE_UPDATE) +
        (this.NB_FAV>0 ? ' <span class="popular">'+esc(this.NB_FAV)+' <i class="fa fa-star"></i></span>' : '') +
        '</div>'+
        '</div>'+
        '<br class="clear"/>'


      }).appendTo(target);
    });


    //-- TODO : replace this with a JS parser
    $('#filter').html(data.filters);
    EDCodex.initDropdownNav();
    EDCodex.enhanceHelpTooltips();

    //if(!EDCodex.fullDetails) $('.fold,.tog_view').toggle();

  },

  /**
   *
   */
/*  'refreshToolbarSeach' : function () {
    $('.dropmenu a').each(function () {
      EDCodex.replaceUrlParam(this,'cat',2);
    });
  },

  'replaceUrlParam' : function (element, paramName, paramValue){
    var url = $(element).attr('href');
    var pattern = new RegExp('('+paramName+'=).*?(&|$)')
    var newUrl=url
    if(url.search(pattern)>=0){
        newUrl = url.replace(pattern,'$1' + paramValue + '$2');
    }
    else{
        newUrl = newUrl + (newUrl.indexOf('?')>0 ? '&' : '?') + paramName + '=' + paramValue
    }
    return newUrl
  },*/

  /**
   * Load requirements for admin
   */
  'initAdmin' : function() {

    $(".tabSort").tablesorter();
    EDCodex.initForm();

    // Load menu counts

    $.getJSON( "datas/stats.json", function( stats ) {
      $('#p_moderate').append($('<span/>', { 'class':'mnu_nb', 'html':stats.tools.MODERATED}));
      $('#p_trash').append($('<span/>',    { 'class':'mnu_nb', 'html':stats.tools.TRASHED}));
      $('#p_claiming').append($('<span/>', { 'class':'mnu_nb', 'html':stats.pending.NB_WAIT}));
      $('#p_users').append($('<span/>',    { 'class':'mnu_nb', 'html':stats.users.ACTIVE}));
    });

  },

  /**
   * Ships page functions
   */
  'edShips' : function() {

    //-- Filters
    $('#list-ships .manufacturer').each(function() {
      var mnfTxt = $(this).html();
      var mnf = mnfTxt.replace(" ", "-");
      if(!$('#flt-mnf #'+mnf).length) {

        $('<a/>', {
          'id': mnf,
          'html': mnfTxt+' (<span class="count">1</span>)'
        }).click(function() {
          $('.ship').not('[data-manufacturer="'+mnfTxt+'"]').hide();
          $('.ship[data-manufacturer="'+mnfTxt+'"]').show(350);
          EDCodex.addTitleVisible(mnfTxt, 'ship');
        }).not('.ship-all').appendTo('#flt-mnf').wrap( "<li></li>" );
      } else {
        var total = parseInt($('#flt-mnf #'+mnf+' .count').html()) +1;
        $('#flt-mnf #'+mnf+' .count').html(total);
      }
    });

    $('#flt-rls a').not('.ship-all').click(function() {
      var rls = $(this).attr('data-rls');
      $('.ship').not('[data-release="'+rls+'"]').hide();
      $('.ship[data-release="'+rls+'"]').show(350);
      EDCodex.addTitleVisible(rls, 'ship');
    });
    $('#flt-rls a').each(function() {
      var total = $('.ship[data-release="'+($(this).attr('data-rls'))+'"]').length;
      $(this).children('.count').html(total);
    })


    //-- Show all

    $('.flt a').click(function() {
      $('.flt a').removeClass('selected');
      $(this).addClass('selected');
      $('#add_title').html();
    //  addTitleVisible('','ship');
    });

    $('.ship-all').click(function(){
      $('.ship').show(350);
      $('.flt a').removeClass('selected');
      $('.ship-all').addClass('selected');
      EDCodex.addTitleVisible('','ship');
    });

    //-- Ship sort
    $('#sort-ships a').click(function() {
      var selSort = $(this).attr('data-sort');
      EDCodex.sortShipsAsc = (EDCodex.sortShips == selSort) ? !EDCodex.sortShipsAsc : (selSort=='price');

      EDCodex.sortShips = selSort;
      sortByType();
      $('#sort-ships a').removeClass('selected asc');
      $(this).addClass('selected').toggleClass('asc');
      (EDCodex.sortShipsAsc ? $(this).addClass('asc') : $(this).removeClass('asc'));
    });

    $('#sort-ships a').first().click();
    EDCodex.addTitleVisible('','ship');

    function sortByType() {
      $("#list-ships .ship")
        .sort(sort_ship)
        .appendTo('#list-ships');
    }

    function sort_ship(a, b) {
      var v1 = parseInt($(a).attr('data-'+EDCodex.sortShips));
      var v2 = parseInt($(b).attr('data-'+EDCodex.sortShips));

      //return 1;
      return (EDCodex.sortShipsAsc) ? (v1 > v2 ? 1 : -1) : (v1 < v2 ? 1 : -1) ;
    }

    //-- Stats ships: get max
    $('#list-ships .ship').each(function(key,el) {

      $(el).find('.stats li').each(function() {
        var curSts = $(this).attr('data-stats');
        var curMax = $('#list-ships').attr('data-max_'+curSts);
        var newMax = parseInt($(el).attr('data-'+curSts));
        if(curMax==undefined || curMax<newMax) $('#list-ships').attr('data-max_'+curSts,newMax);
      });

    });

    //-- Stats ships: build graph
    $('#list-ships .ship').each(function(key,el) {

      $(el).find('.stats li').each(function() {
        var curSts = $(this).attr('data-stats');
        var curMax = parseInt($('#list-ships').attr('data-max_'+curSts));
        var curVal = parseInt($(el).attr('data-'+curSts));
        var ratio = Math.round(curVal*80/curMax);

        $('<a/>', {
          'class': 'bar',
          'width': ratio+'%'
        }).appendTo(this);
      });

    });

    //-- Ship detail: stats animation
    var delay = 1;
    $('#stats_ship li').each(function(key,el) {
      delay = delay + 50;
      setTimeout(function(){
        var width = $(el).attr('data-width');
        $(el).css('width',width+'%');
      }, delay);
    });

    EDCodex.pagination('#reddit_list');
    EDCodex.pagination('#video_list');

  },

  /**
   * Add text to title
   */

  'addTitleVisible' : function(addText, elemClass) {
    if(addText!='') addText = ': '+addText;
    $('#add_title').html(addText+' ('+$('.'+elemClass+':visible').length+')');
  },

  /**
   * Signature page functions
   */
  'edLive' : function() {

    //-- Filters
    $('.live').each(function() {

      //-- Filter by lang
      var lang = $(this).attr('data-lang');
      if(!$('#lang_list #'+lang).length) {

        $('<a/>', {
          'id': lang,
          'html': lang+' (<span class="count">1</span>)'
        }).click(function() {
          $('.live').not('[data-lang="'+lang+'"]').hide();
          $('.live[data-lang="'+lang+'"]').show(350);
          EDCodex.addTitleVisible(lang,'live');

          $('.flt a').removeClass('selected');
          $(this).addClass('selected');

        }).not('.ship-all').appendTo('#lang_list').wrap( "<li></li>" );

      } else {

        var total = parseInt($('#lang_list #'+lang+' .count').html()) +1;
        $('#lang_list #'+lang+' .count').html(total);

      }

      //-- Filter by keyword
      var kw = $(this).attr('data-kw');
      if(kw != '') {
        var kwList=kw.split(',');
        $(kwList).each(function(index,kw) {

          if(!$('#kw_list #'+kw).length) {

            $('<a/>', {
              'id': kw,
              'html': kw+' (<span class="count">1</span>)'
            }).click(function() {
              $('.live').not('[data-kw*="'+kw+'"]').hide();
              $('.live[data-kw*="'+kw+'"]').show(350);
              EDCodex.addTitleVisible(kw,'live');

              $('.flt a').removeClass('selected');
              $(this).addClass('selected');

            }).not('.ship-all').appendTo('#kw_list').wrap( "<li></li>" );

          } else {

            var total = parseInt($('#kw_list #'+kw+' .count').html()) +1;
            $('#kw_list #'+kw+' .count').html(total);

          }
        });
      }

    });


    $('.lang-all,.kw-all').click(function(){
      $('.live').show(350);
      $('.flt a').removeClass('selected');
      $('.lang-all,.kw-all').addClass('selected');
      EDCodex.addTitleVisible('','live');
    });
  },

  /**
   * Signature page functions
   */
  'edSign' : function() {

    $('#sign_color input, #sign_back input').click(function() {
      $(this).parent().siblings().removeClass('selected');
      $(this).parent().addClass('selected');
    });

    $('#edit_sig').click(function() {
      $('.prev_zone, .form_zone').toggle();
    });

    $('.bbcode').click(function() {
      $(this).select();
    });
    $('.get_code').click(function() {
      $('.get_code').next().hide();
      $(this).next().toggle();
    });


    $('#sign_back input, #sign_color input, .sel_rank, #sel_name').change(function() {
      $.ajax({
        type: "POST",
        url: './?m=toolbox&p=sign&preview=1',
        data: $('#sign_gen').serialize()
      }).done(function( data ) {
        var D = new Date();
        var n = D.getTime();
        $('#preview_banner img').attr('src',data+'?'+n);
      });
    });

  },

  /**
   * Build stat page
   */
  'initStats' : function() {

    // Charts

    $.ajax({
      url: "//code.highcharts.com/highcharts.js",
      dataType: "script",
      complete: function() {

        // Init graph

        var options1 = {title:{text:$('#ch_type').attr('data-title')}, chart: {renderTo: 'ch_type', type: 'pie'},series: [{}]};
        var options2 = {title:{text:$('#ch_register').attr('data-title')}, chart: {renderTo: 'ch_register', type: 'area'},
          legend: {enabled: false},xAxis: {categories: []},series: [{}]};
        var options3 = {title:{text:$('#ch_updates').attr('data-title')}, chart: {renderTo: 'ch_updates', type: 'line'},
          legend: {enabled: false},xAxis: {categories: []},series: [{}]};
        var options4 = {title:{text:$('#ch_submits').attr('data-title')}, chart: {renderTo: 'ch_submits', type: 'line'},
          legend: {enabled: false},xAxis: {categories: []},series: [{}]};
        var options5 = {title:{text:$('#ch_history_day').attr('data-title')}, chart: {renderTo: 'ch_history_day', type: 'column'},
          legend: {enabled: false},xAxis: {categories: []},series: [{}]};
        var options6 = {title:{text:$('#ch_register_day').attr('data-title')}, chart: {renderTo: 'ch_register_day', type: 'column'},
          legend: {enabled: false},xAxis: {categories: []},series: [{}]};
        var options7 = {title:{text:$('#ch_cat_tool').attr('data-title')}, chart: {renderTo: 'ch_cat_tool', type: 'column'},
          legend: {enabled: false},xAxis: {categories: []},series: [{}]};


        // parse json stats

        $.getJSON( "datas/stats.json", function( stats ) {

          // Graph tools type
          options1.series[0] = { data: [] };
          jQuery.each(stats.tools.types, function(index,data) {
            options1.series[0].data.push({name:data.TYPE,y:parseInt(data.NB)});
          });
          new Highcharts.Chart(options1);

          // Nb tools by categories
          options7.series[0] = { data: [] };
          jQuery.each(stats.tools.categories, function(index,data) {
            options7.xAxis.categories.push(data.NAME);
            options7.series[0].data.push(parseInt(data.NB));
          });
          new Highcharts.Chart(options7);

          // Graph register monthly
          options2.series[0] = { data: [] };
          jQuery.each(stats.users.register, function(index,data) {
            options2.xAxis.categories.push(data.MONTH);
            options2.series[0].data.push(parseInt(data.NB_SUB));
          });
          new Highcharts.Chart(options2);

          // Graph register daily
          options6.series[0] = { name: 'Registrations', data: [] };
          jQuery.each(stats.registerDay, function(index,data) {
            options6.xAxis.categories.push(index);
            if(data !== null) options6.series[0].data.push(parseInt(data.NB_REGISTER));
            else options6.series[0].data.push(0);
          });
          new Highcharts.Chart(options6);

          // Graph activity
          options5.series[0] = { name: 'Updates', data: [] };
          jQuery.each(stats.historyDay, function(index,data) {
            options5.xAxis.categories.push(index);
            if(data !== null) options5.series[0].data.push(parseInt(data.NB_UPDATES));
            else options5.series[0].data.push(0);
          });
          new Highcharts.Chart(options5);

          // Graph updates
          options3.series[0] = { name: 'Tools', data: [] };
          options3.series[1] = { name: 'Threads', data: [] };
          options3.series[2] = { name: 'Videos', data: [] };
          options3.series[3] = { name: 'Community', data: [] };
          options4.series[0] = { name: 'Submissions', data: [] };
          jQuery.each(stats.history, function(index,data) {
            options3.xAxis.categories.push(data.MONTH);
            options4.xAxis.categories.push(data.MONTH);

            options3.series[0].data.push(parseInt(data.NB_UPD_TOOLS));
            options3.series[1].data.push(parseInt(data.NB_UPD_VIDEOS));
            options3.series[2].data.push(parseInt(data.NB_UPD_THREADS));
            options3.series[3].data.push(parseInt(data.NB_UPD_COMMUNITY));
            options4.series[0].data.push(parseInt(data.NB_NEW));
          });
          new Highcharts.Chart(options3);
          new Highcharts.Chart(options4);

        });

      }
    });

  },


  'initFormAccess' : function() {

    var idEntry = $('#add_access').attr('data-entry');

    $( "#add_user" ).autocomplete({
      source: './?m=userlist&entry='+idEntry
    });
  },

  /**
   * Load requirements for submit / edit
   */
  'initForm' : function() {

    var page = $('body').attr('data-page');

    var formType = $('#entry_edit').attr('data-form');

    $('#type_list a').click(function() {
      $('#type_list a').removeClass('selected');
      $(this).addClass('selected');
      var toolType = $(this).attr('data-type');
      $('#tool_type').val(toolType);
      $('#entry_edit').attr('data-type',toolType);
      $('#edit_type').hide();
      $('#edit_datas').show();
      refreshFieldsAvaible();
      if(formType=='add' && $('.links li').length==0) {
        addLink(1);
      }
      if(formType=='add' && $('.authors li').length==0) {
        addAuthor(1);
      }

      $('#change_type').show();

    });

    /* Toggle desc api */
    toggleDescApi();
    $('#with_api, #use_api').click(function() {
      toggleDescApi();
    });

    /* Change type of an entry */
    $('#change_type').click(function() {
      $(this).hide();
      $('#edit_type').show();
      $('#edit_datas').hide();
    });

    /* Add a link to an entry */
    var nbLink = 2;
    $('#add_link').click(function() {
      addLink(nbLink);
      nbLink++;
    });

    /* Add an author to an entry */
    var nbAuthor = 2;
    $('#add_author').click(function() {
      addAuthor(nbAuthor);
      nbAuthor++;
    });

    /* Add an imge to an entry */
    $('.imgs').sortable({handle: ".handle",cursor: "move",containment: "#tool_img"});
    var nbImage = 2;
    $('#add_image').click(function() {
      addImage(nbImage);
      nbImage++;
    });

    /* More langs */
    $('#more_langs').click(function(){$('.more').toggle()});


    /* Sumo select */

    $('.multiple_sel').SumoSelect({csvDispCount: 9});


    /* JQuery UI datepicker */

    $(".datepick").datepicker({dateFormat: "yy-mm-dd"});

    /* CKEditor launch */

    CKEDITOR.config.extraAllowedContent = 'div(row,columns,large-12,large-6,large-3)';

    var toolbarConf = [
        ['Source'],
        ['Undo','Redo','RemoveFormat'],
        ['Bold','Italic','Strike','Underline'],
        ['NumberedList','BulletedList'],
        ['Link','Unlink']
      ];
    if(page=='pages') toolbarConf.push(['Format']);

    $('.wysiwyg').ckeditor({
      toolbar: toolbarConf,
      contentsCss : [$('body').attr('data-theme-css')]
    });


    /* Switch parts depending on edit or add operation */
    if(formType=='add') {
      $('#edit_type').show();
      $('#edit_datas').hide();
    } else {
      $('#edit_type').hide();
      $('#edit_datas').show();
      refreshFieldsAvaible();
    }

    /* Live character counter for Short description */
    EDCodex.initShortDescCounter();

    /* Hide loader */
    $('#loader').hide();
  }
};


function getStorageJson(element) {

  if(!element.length) return;

  var element = $(element);

  version = $('body').attr('data-version');

  var urlJson = 'datas/search.json';

  if(!simpleStorage.canUse()) return [];

  var versionCur = simpleStorage.get('version');
  if(versionCur != version) {
    simpleStorage.flush();
    simpleStorage.set('version',version);
  }


  // Check if "key" exists in the storage
  var value = simpleStorage.get('search');
  if(!value) {
    // if not - load the data from the server
    value = null;
    $.ajax({
      url: urlJson,
      dataType: "json"
    }).fail(function(jqXHR, textStatus, errorThrown) {
      return null;
    }).done(function( data ) {
      simpleStorage.set('search',data);
      autocompleteSearch(element);
    });
  }
  return value;
}

function autocompleteSearch(element) {

  var element = $(element);
  if(element.length){
    var datas = getStorageJson(element);
    if(datas == null) return false;
    $( element ).autocomplete({
      source: datas,
      position: { my : "right top", at: "right bottom" },
      select: function(event, ui) {
        $('#searchTxt').val(ui.item.value);
        $("#fullSearch").submit();
      }
    })
    .autocomplete( "instance" )._renderItem = function( ul, item ) {
      return $( "<li>" )
        .append( "<a>" +
          (item.d != undefined ? "<span class=\""+item.d+"\">"+item.d+"</span> " : "")+
          item.value +
          (item.a != undefined ? " <em>("+item.a+")</em>" : "")+
          "</a>" )
        .appendTo( ul );
    };
  }

}


function toggleDescApi () {

  if( $('#use_api').is(':checked') ){
    $('.api_desc_use').show();
  } else {
    $('.api_desc_use').hide();
  }

  if( $('#with_api').is(':checked') ){
    $('.api_desc').show();
  } else {
    $('.api_desc').hide();
  }
}


function initRemove(initOnly) {

  var selOnly = (initOnly ? '.init' : '');

  $(selOnly+' .btn_remove, '+selOnly+' .btn_trash').click(function() {
    var alert = $(this).attr('data-alert');
    var op = $(this).hasClass('btn_trash') ? 'DELETE' : 'disable';

    var r = confirm(alert);
    if (r == true) {
      $(this).parent().children('input').val('');
      $(this).parent().hide();
    } else {
      return false;
    }
  });

  if(initOnly) {
    $(selOnly).removeClass('init');
  }

}

function openLightboxDialog(items, startIndex) {
  var dialog = document.getElementById('edcodex-lightbox-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'edcodex-lightbox-dialog';
    dialog.className = 'edcodex-dialog is-lightbox';
    dialog.setAttribute('closedby', 'any');
    dialog.setAttribute('aria-labelledby', 'edcodex-lightbox-title');
    dialog.innerHTML =
      '<div class="edcodex-dialog-header">' +
      '  <h1 id="edcodex-lightbox-title" class="edcodex-dialog-title">Screenshot</h1>' +
      '  <form method="dialog"><button class="edcodex-btn-secondary" value="close" aria-label="Close screenshot">Close</button></form>' +
      '</div>' +
      '<div class="edcodex-dialog-body">' +
      '  <figure class="edcodex-lightbox-figure">' +
      '    <img id="edcodex-lightbox-img" src="" alt="">' +
      '    <figcaption id="edcodex-lightbox-caption" class="edcodex-lightbox-caption"></figcaption>' +
      '  </figure>' +
      '</div>' +
      '<div class="edcodex-dialog-footer">' +
      '  <button type="button" id="edcodex-lightbox-prev" class="edcodex-btn-secondary">Previous</button>' +
      '  <span id="edcodex-lightbox-counter" style="margin-inline-end:auto;"></span>' +
      '  <button type="button" id="edcodex-lightbox-next" class="edcodex-btn-secondary">Next</button>' +
      '</div>';
    document.body.appendChild(dialog);
    attachDialogLightDismiss(dialog);
  }

  var idx = startIndex;
  function render() {
    var item = items[idx];
    var img = document.getElementById('edcodex-lightbox-img');
    var cap = document.getElementById('edcodex-lightbox-caption');
    var title = document.getElementById('edcodex-lightbox-title');
    var counter = document.getElementById('edcodex-lightbox-counter');
    img.src = item.src;
    img.alt = item.alt;
    cap.textContent = item.alt;
    title.textContent = item.alt || 'Screenshot';
    counter.textContent = (idx + 1) + ' / ' + items.length;
    document.getElementById('edcodex-lightbox-prev').style.display = items.length > 1 ? '' : 'none';
    document.getElementById('edcodex-lightbox-next').style.display = items.length > 1 ? '' : 'none';
  }

  document.getElementById('edcodex-lightbox-prev').onclick = function() {
    idx = (idx - 1 + items.length) % items.length;
    render();
  };
  document.getElementById('edcodex-lightbox-next').onclick = function() {
    idx = (idx + 1) % items.length;
    render();
  };

  dialog.onkeydown = function(e) {
    if (items.length <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      idx = (idx - 1 + items.length) % items.length;
      render();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      idx = (idx + 1) % items.length;
      render();
    }
  };

  render();
  if (!dialog.open) dialog.showModal();
}

function openExportDialog(titleText, contentText) {
  if (typeof HTMLDialogElement === 'undefined') {
    var $ta = $('<textarea style="width:100%;height:400px;"></textarea>').val(contentText);
    $('#dialog').empty().append($ta).dialog({ modal: true }).dialog('open');
    return;
  }

  var dialog = document.getElementById('edcodex-export-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'edcodex-export-dialog';
    dialog.className = 'edcodex-dialog';
    dialog.setAttribute('closedby', 'any');
    dialog.setAttribute('aria-labelledby', 'edcodex-export-title');
    dialog.innerHTML =
      '<div class="edcodex-dialog-header">' +
      '  <h1 id="edcodex-export-title" class="edcodex-dialog-title">Export Entry</h1>' +
      '  <form method="dialog"><button class="edcodex-btn-secondary" value="close" aria-label="Close export dialog">Close</button></form>' +
      '</div>' +
      '<div class="edcodex-dialog-body">' +
      '  <textarea id="edcodex-export-output" readonly aria-label="Exported entry content"></textarea>' +
      '</div>' +
      '<div class="edcodex-dialog-footer">' +
      '  <button type="button" id="edcodex-export-copy" class="edcodex-btn-secondary">Copy to clipboard</button>' +
      '  <form method="dialog"><button value="done" autofocus>Done</button></form>' +
      '</div>';
    document.body.appendChild(dialog);
    attachDialogLightDismiss(dialog);

    document.getElementById('edcodex-export-copy').addEventListener('click', function() {
      var btn = this;
      var ta = document.getElementById('edcodex-export-output');
      var text = ta.value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function() {
          btn.textContent = 'Copied!';
          setTimeout(function() { btn.textContent = 'Copy to clipboard'; }, 1800);
        });
      } else {
        ta.select();
        document.execCommand('copy');
        btn.textContent = 'Copied!';
        setTimeout(function() { btn.textContent = 'Copy to clipboard'; }, 1800);
      }
    });
  }

  document.getElementById('edcodex-export-title').textContent = titleText || 'Export Entry';
  document.getElementById('edcodex-export-output').value = contentText;
  if (!dialog.open) dialog.showModal();
}

function initDialog() {
  var $triggers = $('.btn_export, .btn_options[href*="api.php"]');
  $triggers.each(function() {
    var url = $(this).attr('href');
    if (url && url !== '#') {
      $(this).attr('data-url', url);
      $(this).attr('href', '#');
    }
  });

  $triggers.off('click.edcodexExport').on('click.edcodexExport', function(e) {
    e.preventDefault();
    var loadUrl = $(this).attr('data-url');
    var label = $.trim($(this).text()) || 'Export Entry';
    if (!loadUrl) return;

    $.ajax({
      url: loadUrl,
      dataType: 'text',
      success: function(data) {
        openExportDialog(label, data);
      }
    });
  });
}

function addImage (nbImg) {

  var idNew     = '#url_a_n'+nbImg;
  var model     = $("#image_model").clone().html();

  model = model.replace(/NBIMG/gi,nbImg);
  $(".imgs").append('<li class="init">'+model+'</li>');

  initRemove(true);
}
function addAuthor (nbAuthor) {

  var idNew     = '#url_a_n'+nbAuthor;
  var model     = $("#author_model").clone().html();

  model = model.replace(/NBAUTHOR/gi,nbAuthor);
  $(".authors").append('<li class="init">'+model+'</li>');

  initRemove(true);
}
function addLink (nbLink) {
  var idNew     = '#url_a_n'+nbLink;
  var entryType = $('#entry_edit').attr('data-type');
  var model     = $("#link_model").clone().html();

  model = model.replace(/NBLINK/gi,nbLink);
  $(".links").append('<li class="init">'+model+'</li>');

  switch(entryType) {
    case 'video':
      $(idNew).val('videos');
      break;
    case 'thread':
      $(idNew).val('thread');
      break;
  }

  initRemove(true);
}

function refreshFieldsAvaible() {

  var formType = $('#entry_edit').attr('data-type');
  $(".tool, .thread, .video, .news").hide();
  $("."+formType).show();
  if(formType=='tool') {
    $("#tool_links").appendTo("#links_bottom");
  } else {
    $("#tool_links").appendTo("#links_top");
  }

}

/**
 * SVG Loader
 */
var svgLoader = '<svg width="100" height="100" viewbox="0 0 40 40"><path d="m5,8l5,8l5,-8z"   class="l1 d1" /><path d="m5,8l5,-8l5,8z"   class="l1 d2" /><path d="m10,0l5,8l5,-8z"  class="l1 d3" /><path d="m15,8l5,-8l5,8z"  class="l1 d4" /><path d="m20,0l5,8l5,-8z"  class="l1 d5" /><path d="m25,8l5,-8l5,8z"  class="l1 d6" /><path d="m25,8l5,8l5,-8z"  class="l1 d7" /><path d="m30,16l5,-8l5,8z" class="l1 d8" /><path d="m30,16l5,8l5,-8z" class="l1 d9" /><path d="m25,24l5,-8l5,8z" class="l1 d10" /><path d="m25,24l5,8l5,-8z" class="l1 d11" /><path d="m20,32l5,-8l5,8z" class="l1 d13" /><path d="m15,24l5,8l5,-8z" class="l1 d14" /><path d="m10,32l5,-8l5,8z" class="l1 d15" /><path d="m5,24l5,8l5,-8z"  class="l1 d16" /><path d="m5,24l5,-8l5,8z"  class="l1 d17" /><path d="m0,16l5,8l5,-8z"  class="l1 d18" /><path d="m0,16l5,-8l5,8z"  class="l1 d19" /><path d="m10,16l5,-8l5,8z" class="l2 d0" /><path d="m15,8l5,8l5,-8z"  class="l2 d3" /><path d="m20,16l5,-8l5,8z" class="l2 d6"  /><path d="m20,16l5,8l5,-8z" class="l2 d9" /><path d="m15,24l5,-8l5,8z" class="l2 d12" /><path d="m10,16l5,8l5,-8z" class="l2 d15" /></svg>';

/**
 * Simple storage lib : https://github.com/andris9/simpleStorage
 */

(function(a,b){if(typeof define==="function"&&define.amd){define(b)}else{a.simpleStorage=b()}}(this,function(){var o="0.1.3",f=false,g=0,k=false,j=null;function i(){window.localStorage.setItem("__simpleStorageInitTest","tmpval");window.localStorage.removeItem("__simpleStorageInitTest");a();n();h();if("addEventListener" in window){window.addEventListener("pageshow",function(p){if(p.persisted){c()}},false)}k=true}function h(){if("addEventListener" in window){window.addEventListener("storage",c,false)}else{document.attachEvent("onstorage",c)}}function c(){try{a()}catch(p){k=false;return}n()}function a(){var q=localStorage.getItem("simpleStorage");try{f=JSON.parse(q)||{}}catch(p){f={}}g=l()}function d(){try{localStorage.setItem("simpleStorage",JSON.stringify(f));g=l()}catch(p){return p}return true}function l(){var p=localStorage.getItem("simpleStorage");return p?String(p).length:0}function n(){var v,s,p,r,t,u=Infinity,q=0;clearTimeout(j);if(!f||!f.__simpleStorage_meta||!f.__simpleStorage_meta.TTL){return}v=+new Date();t=f.__simpleStorage_meta.TTL.keys||[];r=f.__simpleStorage_meta.TTL.expire||{};for(s=0,p=t.length;s<p;s++){if(r[t[s]]<=v){q++;delete f[t[s]];delete r[t[s]]}else{if(r[t[s]]<u){u=r[t[s]]}break}}if(u!=Infinity){j=setTimeout(n,Math.min(u-v,2147483647))}if(q){t.splice(0,q);b();d()}}function e(s,q){var u=+new Date(),r,p,t=false;q=Number(q)||0;if(q!==0){if(f.hasOwnProperty(s)){if(!f.__simpleStorage_meta){f.__simpleStorage_meta={}}if(!f.__simpleStorage_meta.TTL){f.__simpleStorage_meta.TTL={expire:{},keys:[]}}f.__simpleStorage_meta.TTL.expire[s]=u+q;if(f.__simpleStorage_meta.TTL.expire.hasOwnProperty(s)){for(r=0,p=f.__simpleStorage_meta.TTL.keys.length;r<p;r++){if(f.__simpleStorage_meta.TTL.keys[r]==s){f.__simpleStorage_meta.TTL.keys.splice(r)}}}for(r=0,p=f.__simpleStorage_meta.TTL.keys.length;r<p;r++){if(f.__simpleStorage_meta.TTL.expire[f.__simpleStorage_meta.TTL.keys[r]]>(u+q)){f.__simpleStorage_meta.TTL.keys.splice(r,0,s);t=true;break}}if(!t){f.__simpleStorage_meta.TTL.keys.push(s)}}else{return false}}else{if(f&&f.__simpleStorage_meta&&f.__simpleStorage_meta.TTL){if(f.__simpleStorage_meta.TTL.expire.hasOwnProperty(s)){delete f.__simpleStorage_meta.TTL.expire[s];for(r=0,p=f.__simpleStorage_meta.TTL.keys.length;r<p;r++){if(f.__simpleStorage_meta.TTL.keys[r]==s){f.__simpleStorage_meta.TTL.keys.splice(r,1);break}}}b()}}clearTimeout(j);if(f&&f.__simpleStorage_meta&&f.__simpleStorage_meta.TTL&&f.__simpleStorage_meta.TTL.keys.length){j=setTimeout(n,Math.min(Math.max(f.__simpleStorage_meta.TTL.expire[f.__simpleStorage_meta.TTL.keys[0]]-u,0),2147483647))}return true}function b(){var p=false,r=false,q;if(!f||!f.__simpleStorage_meta){return p}if(f.__simpleStorage_meta.TTL&&!f.__simpleStorage_meta.TTL.keys.length){delete f.__simpleStorage_meta.TTL;p=true}for(q in f.__simpleStorage_meta){if(f.__simpleStorage_meta.hasOwnProperty(q)){r=true;break}}if(!r){delete f.__simpleStorage_meta;p=true}return p}try{i()}catch(m){}return{version:o,canUse:function(){return !!k},set:function(q,s,p){if(q=="__simpleStorage_meta"){return false}if(!f){return false}if(typeof s=="undefined"){return this.deleteKey(q)}p=p||{};try{s=JSON.parse(JSON.stringify(s))}catch(r){return r}f[q]=s;e(q,p.TTL||0);return d()},get:function(p){if(!f){return false}if(f.hasOwnProperty(p)&&p!="__simpleStorage_meta"){if(this.getTTL(p)){return f[p]}}},deleteKey:function(p){if(!f){return false}if(p in f){delete f[p];e(p,0);return d()}return false},setTTL:function(q,p){if(!f){return false}e(q,p);return d()},getTTL:function(q){var p;if(!f){return false}if(f.hasOwnProperty(q)){if(f.__simpleStorage_meta&&f.__simpleStorage_meta.TTL&&f.__simpleStorage_meta.TTL.expire&&f.__simpleStorage_meta.TTL.expire.hasOwnProperty(q)){p=Math.max(f.__simpleStorage_meta.TTL.expire[q]-(+new Date())||0,0);return p||false}else{return Infinity}}return false},flush:function(){if(!f){return false}f={};try{localStorage.removeItem("simpleStorage");return true}catch(p){return p}},index:function(){if(!f){return false}var p=[],q;for(q in f){if(f.hasOwnProperty(q)&&q!="__simpleStorage_meta"){p.push(q)}}return p},storageSize:function(){return g}}}));
