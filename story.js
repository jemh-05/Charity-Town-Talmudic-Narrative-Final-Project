// Created with Squiffy 5.1.5
// https://github.com/textadventures/squiffy

(function(){
/* jshint quotmark: single */
/* jshint evil: true */

var squiffy = {};

(function () {
    'use strict';

    squiffy.story = {};

    var initLinkHandler = function () {
        var handleLink = function (link) {
            if (link.hasClass('disabled')) return;
            var passage = link.data('passage');
            var section = link.data('section');
            var rotateAttr = link.attr('data-rotate');
            var sequenceAttr = link.attr('data-sequence');
            if (passage) {
                disableLink(link);
                squiffy.set('_turncount', squiffy.get('_turncount') + 1);
                passage = processLink(passage);
                if (passage) {
                    currentSection.append('<hr/>');
                    squiffy.story.passage(passage);
                }
                var turnPassage = '@' + squiffy.get('_turncount');
                if (turnPassage in squiffy.story.section.passages) {
                    squiffy.story.passage(turnPassage);
                }
                if ('@last' in squiffy.story.section.passages && squiffy.get('_turncount')>= squiffy.story.section.passageCount) {
                    squiffy.story.passage('@last');
                }
            }
            else if (section) {
                currentSection.append('<hr/>');
                disableLink(link);
                section = processLink(section);
                squiffy.story.go(section);
            }
            else if (rotateAttr || sequenceAttr) {
                var result = rotate(rotateAttr || sequenceAttr, rotateAttr ? link.text() : '');
                link.html(result[0].replace(/&quot;/g, '"').replace(/&#39;/g, '\''));
                var dataAttribute = rotateAttr ? 'data-rotate' : 'data-sequence';
                link.attr(dataAttribute, result[1]);
                if (!result[1]) {
                    disableLink(link);
                }
                if (link.attr('data-attribute')) {
                    squiffy.set(link.attr('data-attribute'), result[0]);
                }
                squiffy.story.save();
            }
        };

        squiffy.ui.output.on('click', 'a.squiffy-link', function () {
            handleLink(jQuery(this));
        });

        squiffy.ui.output.on('keypress', 'a.squiffy-link', function (e) {
            if (e.which !== 13) return;
            handleLink(jQuery(this));
        });

        squiffy.ui.output.on('mousedown', 'a.squiffy-link', function (event) {
            event.preventDefault();
        });
    };

    var disableLink = function (link) {
        link.addClass('disabled');
        link.attr('tabindex', -1);
    }
    
    squiffy.story.begin = function () {
        if (!squiffy.story.load()) {
            squiffy.story.go(squiffy.story.start);
        }
    };

    var processLink = function(link) {
        link = String(link);
        var sections = link.split(',');
        var first = true;
        var target = null;
        sections.forEach(function (section) {
            section = section.trim();
            if (startsWith(section, '@replace ')) {
                replaceLabel(section.substring(9));
            }
            else {
                if (first) {
                    target = section;
                }
                else {
                    setAttribute(section);
                }
            }
            first = false;
        });
        return target;
    };

    var setAttribute = function(expr) {
    expr = expr.replace(/^(\w*\s*):=(.*)$/, (match,name,value) => (name + "=" + squiffy.ui.processText(value)));
        var lhs, rhs, op, value;
        var setRegex = /^([\w]*)\s*=\s*(.*)$/;
        var setMatch = setRegex.exec(expr);
        if (setMatch) {
            lhs = setMatch[1];
            rhs = setMatch[2];
            if (isNaN(rhs)) {
                if(startsWith(rhs,"@")) rhs=squiffy.get(rhs.substring(1));
                squiffy.set(lhs, rhs);
            }
            else {
                squiffy.set(lhs, parseFloat(rhs));
            }
        }
        else {
            var incDecRegex = /^([\w]*)\s*([\+\-\*\/])=\s*(.*)$/;
            var incDecMatch = incDecRegex.exec(expr);
            if (incDecMatch) {
                lhs = incDecMatch[1];
                op = incDecMatch[2];
                rhs = incDecMatch[3];
                if(startsWith(rhs,"@")) rhs=squiffy.get(rhs.substring(1));
                rhs = parseFloat(rhs);
                value = squiffy.get(lhs);
                if (value === null) value = 0;
                if (op == '+') {
                    value += rhs;
                }
                if (op == '-') {
                    value -= rhs;
                }
                if (op == '*') {
                    value *= rhs;
                }
                if (op == '/') {
                    value /= rhs;
                }
                squiffy.set(lhs, value);
            }
            else {
                value = true;
                if (startsWith(expr, 'not ')) {
                    expr = expr.substring(4);
                    value = false;
                }
                squiffy.set(expr, value);
            }
        }
    };

    var replaceLabel = function(expr) {
        var regex = /^([\w]*)\s*=\s*(.*)$/;
        var match = regex.exec(expr);
        if (!match) return;
        var label = match[1];
        var text = match[2];
        if (text in squiffy.story.section.passages) {
            text = squiffy.story.section.passages[text].text;
        }
        else if (text in squiffy.story.sections) {
            text = squiffy.story.sections[text].text;
        }
        var stripParags = /^<p>(.*)<\/p>$/;
        var stripParagsMatch = stripParags.exec(text);
        if (stripParagsMatch) {
            text = stripParagsMatch[1];
        }
        var $labels = squiffy.ui.output.find('.squiffy-label-' + label);
        $labels.fadeOut(1000, function() {
            $labels.html(squiffy.ui.processText(text));
            $labels.fadeIn(1000, function() {
                squiffy.story.save();
            });
        });
    };

    squiffy.story.go = function(section) {
        squiffy.set('_transition', null);
        newSection();
        squiffy.story.section = squiffy.story.sections[section];
        if (!squiffy.story.section) return;
        squiffy.set('_section', section);
        setSeen(section);
        var master = squiffy.story.sections[''];
        if (master) {
            squiffy.story.run(master);
            squiffy.ui.write(master.text);
        }
        squiffy.story.run(squiffy.story.section);
        // The JS might have changed which section we're in
        if (squiffy.get('_section') == section) {
            squiffy.set('_turncount', 0);
            squiffy.ui.write(squiffy.story.section.text);
            squiffy.story.save();
        }
    };

    squiffy.story.run = function(section) {
        if (section.clear) {
            squiffy.ui.clearScreen();
        }
        if (section.attributes) {
            processAttributes(section.attributes.map(line => line.replace(/^random\s*:\s*(\w+)\s*=\s*(.+)/i, (line, attr, options) => (options = options.split("|")) ? attr + " = " + options[Math.floor(Math.random() * options.length)] : line)));
        }
        if (section.js) {
            section.js();
        }
    };

    squiffy.story.passage = function(passageName) {
        var passage = squiffy.story.section.passages[passageName];
        var masterSection = squiffy.story.sections[''];
        if (!passage && masterSection) passage = masterSection.passages[passageName];
        if (!passage) return;
        setSeen(passageName);
        if (masterSection) {
            var masterPassage = masterSection.passages[''];
            if (masterPassage) {
                squiffy.story.run(masterPassage);
                squiffy.ui.write(masterPassage.text);
            }
        }
        var master = squiffy.story.section.passages[''];
        if (master) {
            squiffy.story.run(master);
            squiffy.ui.write(master.text);
        }
        squiffy.story.run(passage);
        squiffy.ui.write(passage.text);
        squiffy.story.save();
    };

    var processAttributes = function(attributes) {
        attributes.forEach(function (attribute) {
            if (startsWith(attribute, '@replace ')) {
                replaceLabel(attribute.substring(9));
            }
            else {
                setAttribute(attribute);
            }
        });
    };

    squiffy.story.restart = function() {
        if (squiffy.ui.settings.persist && window.localStorage) {
            var keys = Object.keys(localStorage);
            jQuery.each(keys, function (idx, key) {
                if (startsWith(key, squiffy.story.id)) {
                    localStorage.removeItem(key);
                }
            });
        }
        else {
            squiffy.storageFallback = {};
        }
        if (squiffy.ui.settings.scroll === 'element') {
            squiffy.ui.output.html('');
            squiffy.story.begin();
        }
        else {
            location.reload();
        }
    };

    squiffy.story.save = function() {
        squiffy.set('_output', squiffy.ui.output.html());
    };

    squiffy.story.load = function() {
        var output = squiffy.get('_output');
        if (!output) return false;
        squiffy.ui.output.html(output);
        currentSection = jQuery('#' + squiffy.get('_output-section'));
        squiffy.story.section = squiffy.story.sections[squiffy.get('_section')];
        var transition = squiffy.get('_transition');
        if (transition) {
            eval('(' + transition + ')()');
        }
        return true;
    };

    var setSeen = function(sectionName) {
        var seenSections = squiffy.get('_seen_sections');
        if (!seenSections) seenSections = [];
        if (seenSections.indexOf(sectionName) == -1) {
            seenSections.push(sectionName);
            squiffy.set('_seen_sections', seenSections);
        }
    };

    squiffy.story.seen = function(sectionName) {
        var seenSections = squiffy.get('_seen_sections');
        if (!seenSections) return false;
        return (seenSections.indexOf(sectionName) > -1);
    };
    
    squiffy.ui = {};

    var currentSection = null;
    var screenIsClear = true;
    var scrollPosition = 0;

    var newSection = function() {
        if (currentSection) {
            disableLink(jQuery('.squiffy-link', currentSection));
        currentSection.find('input').each(function () {
                set ($(this).data('attribute') || this.id, this.value);
                this.disabled = true;
        });
        currentSection.find("[contenteditable]").each(function () {
                set ($(this).data('attribute') || this.id, this.innerHTML);
                this.disabled = true;
        });
                currentSection.find('textarea').each(function () {
                set ($(this).data('attribute') || this.id, this.value);
                this.disabled = true;
        });

        }

        var sectionCount = squiffy.get('_section-count') + 1;
        squiffy.set('_section-count', sectionCount);
        var id = 'squiffy-section-' + sectionCount;
        currentSection = jQuery('<div/>', {
            id: id,
        }).appendTo(squiffy.ui.output);
        squiffy.set('_output-section', id);
    };

    squiffy.ui.write = function(text) {
        screenIsClear = false;
        scrollPosition = squiffy.ui.output.height();
        currentSection.append(jQuery('<div/>').html(squiffy.ui.processText(text)));
        squiffy.ui.scrollToEnd();
    };

    squiffy.ui.clearScreen = function() {
        squiffy.ui.output.html('');
        screenIsClear = true;
        newSection();
    };

    squiffy.ui.scrollToEnd = function() {
        var scrollTo, currentScrollTop, distance, duration;
        if (squiffy.ui.settings.scroll === 'element') {
            scrollTo = squiffy.ui.output[0].scrollHeight - squiffy.ui.output.height();
            currentScrollTop = squiffy.ui.output.scrollTop();
            if (scrollTo > currentScrollTop) {
                distance = scrollTo - currentScrollTop;
                duration = distance / 0.4;
                squiffy.ui.output.stop().animate({ scrollTop: scrollTo }, duration);
            }
        }
        else {
            scrollTo = scrollPosition;
            currentScrollTop = Math.max(jQuery('body').scrollTop(), jQuery('html').scrollTop());
            if (scrollTo > currentScrollTop) {
                var maxScrollTop = jQuery(document).height() - jQuery(window).height();
                if (scrollTo > maxScrollTop) scrollTo = maxScrollTop;
                distance = scrollTo - currentScrollTop;
                duration = distance / 0.5;
                jQuery('body,html').stop().animate({ scrollTop: scrollTo }, duration);
            }
        }
    };

    squiffy.ui.processText = function(text) {
        function process(text, data) {
            var containsUnprocessedSection = false;
            var open = text.indexOf('{');
            var close;
            
            if (open > -1) {
                var nestCount = 1;
                var searchStart = open + 1;
                var finished = false;
             
                while (!finished) {
                    var nextOpen = text.indexOf('{', searchStart);
                    var nextClose = text.indexOf('}', searchStart);
         
                    if (nextClose > -1) {
                        if (nextOpen > -1 && nextOpen < nextClose) {
                            nestCount++;
                            searchStart = nextOpen + 1;
                        }
                        else {
                            nestCount--;
                            searchStart = nextClose + 1;
                            if (nestCount === 0) {
                                close = nextClose;
                                containsUnprocessedSection = true;
                                finished = true;
                            }
                        }
                    }
                    else {
                        finished = true;
                    }
                }
            }
            
            if (containsUnprocessedSection) {
                var section = text.substring(open + 1, close);
                var value = processTextCommand(section, data);
                text = text.substring(0, open) + value + process(text.substring(close + 1), data);
            }
            
            return (text);
        }

        function processTextCommand(text, data) {
            if (startsWith(text, 'if ')) {
                return processTextCommand_If(text, data);
            }
            else if (startsWith(text, 'else:')) {
                return processTextCommand_Else(text, data);
            }
            else if (startsWith(text, 'label:')) {
                return processTextCommand_Label(text, data);
            }
            else if (/^rotate[: ]/.test(text)) {
                return processTextCommand_Rotate('rotate', text, data);
            }
            else if (/^sequence[: ]/.test(text)) {
                return processTextCommand_Rotate('sequence', text, data);   
            }
            else if (text in squiffy.story.section.passages) {
                return process(squiffy.story.section.passages[text].text, data);
            }
            else if (text in squiffy.story.sections) {
                return process(squiffy.story.sections[text].text, data);
            }
            else if (startsWith(text,'@') && !startsWith(text,'@replace')) {
                processAttributes(text.substring(1).split(","));
                return "";
            }
            return squiffy.get(text);
        }

        function processTextCommand_If(section, data) {
            var command = section.substring(3);
            var colon = command.indexOf(':');
            if (colon == -1) {
                return ('{if ' + command + '}');
            }

            var text = command.substring(colon + 1);
            var condition = command.substring(0, colon);
            condition = condition.replace("<", "&lt;");
            var operatorRegex = /([\w ]*)(=|&lt;=|&gt;=|&lt;&gt;|&lt;|&gt;)(.*)/;
            var match = operatorRegex.exec(condition);

            var result = false;

            if (match) {
                var lhs = squiffy.get(match[1]);
                var op = match[2];
                var rhs = match[3];

                if(startsWith(rhs,'@')) rhs=squiffy.get(rhs.substring(1));
                
                if (op == '=' && lhs == rhs) result = true;
                if (op == '&lt;&gt;' && lhs != rhs) result = true;
                if (op == '&gt;' && lhs > rhs) result = true;
                if (op == '&lt;' && lhs < rhs) result = true;
                if (op == '&gt;=' && lhs >= rhs) result = true;
                if (op == '&lt;=' && lhs <= rhs) result = true;
            }
            else {
                var checkValue = true;
                if (startsWith(condition, 'not ')) {
                    condition = condition.substring(4);
                    checkValue = false;
                }

                if (startsWith(condition, 'seen ')) {
                    result = (squiffy.story.seen(condition.substring(5)) == checkValue);
                }
                else {
                    var value = squiffy.get(condition);
                    if (value === null) value = false;
                    result = (value == checkValue);
                }
            }

            var textResult = result ? process(text, data) : '';

            data.lastIf = result;
            return textResult;
        }

        function processTextCommand_Else(section, data) {
            if (!('lastIf' in data) || data.lastIf) return '';
            var text = section.substring(5);
            return process(text, data);
        }

        function processTextCommand_Label(section, data) {
            var command = section.substring(6);
            var eq = command.indexOf('=');
            if (eq == -1) {
                return ('{label:' + command + '}');
            }

            var text = command.substring(eq + 1);
            var label = command.substring(0, eq);

            return '<span class="squiffy-label-' + label + '">' + process(text, data) + '</span>';
        }

        function processTextCommand_Rotate(type, section, data) {
            var options;
            var attribute = '';
            if (section.substring(type.length, type.length + 1) == ' ') {
                var colon = section.indexOf(':');
                if (colon == -1) {
                    return '{' + section + '}';
                }
                options = section.substring(colon + 1);
                attribute = section.substring(type.length + 1, colon);
            }
            else {
                options = section.substring(type.length + 1);
            }
            var rotation = rotate(options.replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
            if (attribute) {
                squiffy.set(attribute, rotation[0]);
            }
            return '<a class="squiffy-link" data-' + type + '="' + rotation[1] + '" data-attribute="' + attribute + '" role="link">' + rotation[0] + '</a>';
        }

        var data = {
            fulltext: text
        };
        return process(text, data);
    };

    squiffy.ui.transition = function(f) {
        squiffy.set('_transition', f.toString());
        f();
    };

    squiffy.storageFallback = {};

    squiffy.set = function(attribute, value) {
        if (typeof value === 'undefined') value = true;
        if (squiffy.ui.settings.persist && window.localStorage) {
            localStorage[squiffy.story.id + '-' + attribute] = JSON.stringify(value);
        }
        else {
            squiffy.storageFallback[attribute] = JSON.stringify(value);
        }
        squiffy.ui.settings.onSet(attribute, value);
    };

    squiffy.get = function(attribute) {
        var result;
        if (squiffy.ui.settings.persist && window.localStorage) {
            result = localStorage[squiffy.story.id + '-' + attribute];
        }
        else {
            result = squiffy.storageFallback[attribute];
        }
        if (!result) return null;
        return JSON.parse(result);
    };

    var startsWith = function(string, prefix) {
        return string.substring(0, prefix.length) === prefix;
    };

    var rotate = function(options, current) {
        var colon = options.indexOf(':');
        if (colon == -1) {
            return [options, current];
        }
        var next = options.substring(0, colon);
        var remaining = options.substring(colon + 1);
        if (current) remaining += ':' + current;
        return [next, remaining];
    };

    var methods = {
        init: function (options) {
            var settings = jQuery.extend({
                scroll: 'body',
                persist: true,
                restartPrompt: true,
                onSet: function (attribute, value) {}
            }, options);

            squiffy.ui.output = this;
            squiffy.ui.restart = jQuery(settings.restart);
            squiffy.ui.settings = settings;

            if (settings.scroll === 'element') {
                squiffy.ui.output.css('overflow-y', 'auto');
            }

            initLinkHandler();
            squiffy.story.begin();
            
            return this;
        },
        get: function (attribute) {
            return squiffy.get(attribute);
        },
        set: function (attribute, value) {
            squiffy.set(attribute, value);
        },
        restart: function () {
            if (!squiffy.ui.settings.restartPrompt || confirm('Are you sure you want to restart?')) {
                squiffy.story.restart();
            }
        }
    };

    jQuery.fn.squiffy = function (methodOrOptions) {
        if (methods[methodOrOptions]) {
            return methods[methodOrOptions]
                .apply(this, Array.prototype.slice.call(arguments, 1));
        }
        else if (typeof methodOrOptions === 'object' || ! methodOrOptions) {
            return methods.init.apply(this, arguments);
        } else {
            jQuery.error('Method ' +  methodOrOptions + ' does not exist');
        }
    };
})();

var get = squiffy.get;
var set = squiffy.set;


squiffy.story.start = '_default';
squiffy.story.id = '34facb8292';
squiffy.story.sections = {
	'_default': {
		'text': "<p>We open in a town like any other. Men and women. Young and old. And most importantly, rich and poor. With wealth comes the responsibility of what to do with it. That’s where you come in, dear traveler. Each choice you make from here on out will affect your story. For some encounters, there aren’t wrong choices, just different paths. For others, there most certainly are. Use your best judgement and choose wisely, traveler. </p>\n<p><a class=\"squiffy-link link-section\" data-section=\"Begin at the charity fund\" role=\"link\" tabindex=\"0\">Begin at the charity fund</a></p>",
		'passages': {
		},
	},
	'Begin at the charity fund': {
		'text': "<p>Clerk: The law our town lives by is God’s command that “You shall surely open your hand to him, and shall surely lend him sufficient for his deficiency in that which is deficient for him” (Deuteronomy 15:8).</p>\n<p>You notice something. \nYou: What does ‘sufficient for his deficiency’ actually mean” Do you have to make every poor man a wealthy one? </p>\n<p>Clerk: That’s where it gets a bit tricky, traveler. We take it to mean what the poor man may have been accustomed to, before he lost his wealth. Then, some absences constitute a true deficiency, rather than an extravagant indulgence. Would you like to help us with our charity, so that you can see what I mean? We could always use an extra pair of hands. </p>\n<p>You: Where do I <a class=\"squiffy-link link-passage\" data-passage=\"start\" role=\"link\" tabindex=\"0\">start</a>?</p>",
		'passages': {
			'start': {
				'text': "<p>– Case 1: The Horse and the Servant –</p>\n<p>You see a poor man standing beside a horse. He catches your eye and waves to you, capturing your attention. \nMan: Excuse me, traveler. You wouldn’t happen to be coming from the charity house, would you? \nYou: I am. \nMan: I’m so glad you’re here. I’ve run into a slight problem. Now, you’re not from around here, so you couldn’t have known, but I’m descended from the noble family, the Kardashians, although as you can see, I’ve fallen quite below my station.</p>\n<p>You are in awe. You never thought you’d get to meet a man from the Kardashian family. </p>\n<p>Kardashian: Normally, the rabbis provide me with a horse and servant to run in front of me. As you can see I’ve got the one, but not the other. I’ve just gotten word that the usual boy has taken ill. What do you think I should do? </p>\n<p>Choice A: <a class=\"squiffy-link link-section\" data-section=\"Tell Kardashian to do without the servant for today.\" role=\"link\" tabindex=\"0\">Tell Kardashian to do without the servant for today.</a></p>\n<p>Choice B: <a class=\"squiffy-link link-section\" data-section=\"Offer to run in front of the horse yourself.\" role=\"link\" tabindex=\"0\">Offer to run in front of the horse yourself.</a></p>",
			},
		},
	},
	'Tell Kardashian to do without the servant for today.': {
		'text': "<p>Kardashian: I suppose you’re right. Well, good day to you, traveler. </p>\n<p>Karshian rides off into town. Then, you hear a huffing and puffing behind you.</p>\n<p>??: Wait! Kardashian! Your servant!</p>\n<p>You turn to the stranger, confused by his urgency.</p>\n<p>You: Who are you? </p>\n<p>Hillel: I am Hilliel the Elder. Were you the servant sent for that man? </p>\n<p>You: Me? No. I’m just a traveler passing through. But the man, Kardashian, did tell me that the servant sent for him had taken ill. Is there a problem?</p>\n<p>Hillel: <em>Gasp</em> Traveler, don’t you know our town’s cardinal rule? ‘Sufficient for his deficiency?’</p>\n<p>You: Sounds familiar…</p>\n<p>Hillel: Excuse me, if you will not run before Kardashian’s horse, I will do so myself. Good day. </p>\n<p>Hillel the Elder chases after Kardashian and his horse faster than you ever thought possible. This dictate is more serious than you thought.</p>\n<p>??: Pardon me! </p>\n<p>You turn and see a boy carrying litras upon litras of meat. </p>\n<p>You: Can I help you, boy? </p>\n<p>Meat Boy: Yes, in fact you can. Do you know the way to Galilee? </p>\n<p>You: The next town over? </p>\n<p>Meat Boy: Yes, yes that’s the one! </p>\n<p>You: Yes, it’s not but a ten minute walk from here. </p>\n<p>Meat Boy: In which direction? </p>\n<p>You: North.</p>\n<p>Meat Boy begins to walk south. </p>\n<p>Choice A: <a class=\"squiffy-link link-section\" data-section=\"Show Meat Boy the way\" role=\"link\" tabindex=\"0\">Show Meat Boy the way</a></p>\n<p>Choice B: <a class=\"squiffy-link link-section\" data-section=\"Let Meat Boy continue walking south\" role=\"link\" tabindex=\"0\">Let Meat Boy continue walking south</a></p>",
		'passages': {
		},
	},
	'Show Meat Boy the way': {
		'text': "<p>– Case 2: The Litra of Meat –</p>\n<p>You: You know what? Why don’t I just show you? And let me help you carry all this meat. </p>\n<p>Meat Boy: Thank you so much, traveler. It’s only my first week on the job, so still getting the hang of it. </p>\n<p>You: Are you from around here? </p>\n<p>Meat Boy: No sir. I’m from Galilee. </p>\n<p>You: As in, the place–</p>\n<p>Meat Boy: Yes as in the place I need to go. Sometimes I can get a bit turned around, you know what I mean? </p>\n<p>You: Sure. </p>\n<p>You do not know what he means. </p>\n<p>You: So, what are you doing with all of this meat? </p>\n<p>Meat Boy: Well, does the name Kardashian mean anything to you? </p>\n<p>You: Funny you should ask, it does…</p>\n<p>Meat Boy: Well, one of the descendants of the family has fallen on some hard times. Charity is a pretty big deal around here, especially for people who are used to…cushier provisions. </p>\n<p>You: So I’ve heard. </p>\n<p>Meat Boy: Anyway, the people of Galilee have taken it upon themselves to provide this Kardashian fellow with a litra of meat every day. </p>\n<p>You look at the meat in your arms and the meat in Meat Boy’s </p>\n<p>You: This seems like much more than a litra.</p>\n<p>Meat Boy: Astute observation, traveler!</p>\n<p>You: Was that sarcasm? </p>\n<p>Meat Boy: No! Why would you ever think that? </p>\n<p>You: Okay, that was sarcasm. </p>\n<p>Meat Boy: Because our town is so small, we have to slaughter a whole animal to provide Kardashian with the litra. </p>\n<p>You: So you slaughter a whole animal everyday? For one guy? </p>\n<p>Meat Boy: Yessiree. </p>\n<p>You: Wow, these Kardashians sure get some nice treatment. </p>\n<p>Meat Boy: Well, they have to. The consequences will be deadly otherwise. </p>\n<p>You: Deadly? What on earth are you talking about? </p>\n<p>Meat Boy: You don’t know the story of Rabbi Nehemya? How he killed a man with just one spoonful of lentils? </p>\n<p>You: You must be joking.</p>\n<p>Meat Boy: Dead serious. Pun intended. Well, do you wanna <a class=\"squiffy-link link-passage\" data-passage=\"hear\" role=\"link\" tabindex=\"0\">hear</a> it? </p>",
		'passages': {
			'hear': {
				'text': "<p>Meat Boy clears his throat. </p>\n<p>Meat Boy: It was a dark and stormy night. Probably. So there’s this guy who shows up to Rabbi Neḥemya asking for charity, right? And Neḥemya does this thing where he asks people what they’re used to eating, kind of to figure out their needs. So, usual intake questions: “What do you usually have for dinner?” And the guy, totally straight-faced, says, “Oh, you know… fatty meat and aged wine.” Like that’s his normal meal. Neḥemya sort of raises an eyebrow and says, “Listen… would you be willing to tone it down a bit and just eat what I eat? Lentils?” I mean, he’s a rabbi, not like the guy is rolling in it. The poor man says yes, joins him, eats the lentils — and then he dies.</p>\n<p>You: For real? </p>\n<p>Meat Boy: For real. Because his body was so pampered, he literally couldn’t handle basic food.</p>\n<p>You: So Nehemya killed a man, pretty much. </p>\n<p>Meat Boy: That’s where it gets kinda fishy…You could say that Nehemya killed the man. But Nehemya likes to say that the guy had it coming because he’d spoiled himself so thoroughly that plain food became dangerous. So it wasn’t Neḥemya’s lentils that killed him, but his own indulgence that made him too fragile to survive them. </p>\n<p>You: How old are you? </p>\n<p>Meat Boy: Don’t worry about it.</p>\n<p>The two of you approach a big sign that reads NOW ENTERING GALILEE</p>\n<p>You: This is you. </p>\n<p>Meat Boy: Oh yeah…this does look familiar. </p>\n<p>You: Do you not…see the sign? Right in front of you? </p>\n<p>Meat Boy: I can’t read. </p>\n<p>You: Right. Peasant illiteracy. Forgot about that one. Well, so long Meat Boy! </p>\n<p>Meat Boy: Did you just call me Meat B–</p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Continue into Galilee\" role=\"link\" tabindex=\"0\">Continue into Galilee</a></p>",
			},
			'Continue into Galilee': {
				'text': "<p>– Case 3: Rava and His Sister – </p>\n<p>You continue to walk through Galilee, a little town — it’s a quiet village. You’re sure that every day is like the one before. It’s a little town, full of little people, waking up to say….</p>\n<p>??: Bonjour! </p>\n<p>You: Bonjour? </p>\n<p>??: I mean, hello. Sorry, I’m not sure what came over me. You’re not from around here, are you? </p>\n<p>You: No. I assume you are, though.</p>\n<p>??: Clever traveler. I’m Rava’s Sister. Pleasure to meet you.</p>\n<p>You: That’s your name? </p>\n<p>Sister: Yep, pretty unfortunate, I know. But I like to take it in stride. </p>\n<p>She shrugs, and you notice for the first time two bags in her hands. </p>\n<p>You: What’s in those? Looks heavy. </p>\n<p>Sister: Just some fattened hen and aged wine. </p>\n<p>You: Just…for yourself? </p>\n<p>Sister: I’m going to choose not to take offense to that. But no, it is not just for me. I’m going to visit my brother. </p>\n<p>You: Aw, that’s sweet. Is this, like, a regular thing you guys do? </p>\n<p>Sister: No. I haven’t seen him in 13 years, actually. </p>\n<p>You: Jeez. What happened? </p>\n<p>Rava’s Sister’s eyes seem distant for a moment. </p>\n<p>Sister: A story for another day.</p>\n<p>You: Let me help you carry one of those. </p>\n<p>Sister: Oh, thank you dear. That’s all right. We’re just about <a class=\"squiffy-link link-passage\" data-passage=\"there\" role=\"link\" tabindex=\"0\">there</a>.</p>",
			},
			'there': {
				'text': "<p>The two of you approach a small cottage with a thatched roof and a square window. On the stoop you see two men in a heated conversation, one you assume is Rava. </p>\n<p>Sister: Brother? What’s going on here? </p>\n<p>Rava: Sister? It’s been thirteen years! What are you doing here? </p>\n<p>Sister: I was in the neighborhood and thought I’d say hello. I also come bearing gifts! I hope you haven’t supped yet; it’s fattened hen and aged wine. </p>\n<p>Rava’s face falls. </p>\n<p>Rava: What did you say? </p>\n<p>Man: Ha! I knew it! </p>\n<p>You: What’s going on? </p>\n<p>Rava: Sister, who is this? Your betrothed? </p>\n<p>Sister: God no! Just a traveler who’s entertaining me with some conversation for the way. </p>\n<p>You: Okay, ouch. But yes, I am merely a traveler. A traveler curious about what is going on here. </p>\n<p>Rava: Very well. I suppose you should all come in and enjoy this fattened hen and aged wine my sister has so graciously brought us. You don’t mind, do you sister? </p>\n<p>Sister: Not at all! The more the merrier, and I must admit, I am also intrigued. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Enter\" role=\"link\" tabindex=\"0\">Enter</a> into the house</p>",
			},
			'Enter': {
				'text': "<p>Your eclectic group heads into Rava’s cottage and sits around the table, while his sister doles out the wine and poultry. </p>\n<p>Rava: Now, where to begin. </p>\n<p>Man: With me, probably</p>\n<p>The Man already has his face stuffed with hen. It is kind of gross. </p>\n<p>Rava: So, this guy came to my door asking for charity. Fine, sure, I’m a nice guy. I asked him what he normally eats, the classic question. He then proceeds to tell me that he’s used to fattened hen and aged wine. Like, that’s his regular meal. This pisses me off a little. Rightfully I think.</p>\n<p>Man: Well, clearly wrongfully. </p>\n<p>Rava: I don’t appreciate interruptions. </p>\n<p>Rava snatches the bottle away from the Man before he can poor himself more. </p>\n<p>Rava: Anyway, I asked him whether he wasn’t concerned about placing such a burden on the community by expecting food like that. For charity, no less. </p>\n<p>Man: But I said ‘It’s not their money I’m eating. I receive my sustenance from the Merciful One.’ You guys know what I’m talking about, right? That verse from Psalms — that God gives each person what’s appropriate in its time, and that the community is only the agent carrying that out.</p>\n<p>Sister: A sound point. Apologies brother, I think I’m with the man on this one. </p>\n<p>Man: Ha! </p>\n<p>Rava: I started to argue with him, until you two showed up. With the hen, and the wine. </p>\n<p>Man: Divine providence! To be sure. </p>\n<p>Rava: It was difficult to refute then. It was as if God himself had come down and told me ‘you were wrong’ Himself. There’s no other explanation for the convenience of the timing. </p>\n<p>Man: And here we are. Eating your delicious hen and drinking your delicious wine. </p>\n<p>You: I have a question. \nRava jumps. </p>\n<p>Rava: Gah! I forgot you were here. What do you want, traveler? \nYou: Well, if the community is the “agent of God” for charity, then doesn’t that impose a heavy, and sometimes unreasonable burden on the community? </p>\n<p>Sister: I see what he’s saying. Like that story with the Kardashian and his litra of meat. </p>\n<p>You: Yes exactly. </p>\n<p>Man: Well, who are we to argue with the divine. What God says goes. And clearly, God says “let them eat fattened hen!” </p>\n<p>Sitting at Rava’s table, you are sure there’s more to this story. More investigations to be done. The question remains, traveler: do you continue onward? </p>\n<p><a class=\"squiffy-link link-section\" data-section=\"Continue Onward\" role=\"link\" tabindex=\"0\">Continue Onward</a></p>\n<p><a class=\"squiffy-link link-section\" data-section=\"End Your Journey Here\" role=\"link\" tabindex=\"0\">End Your Journey Here</a></p>",
			},
		},
	},
	'Continue Onward': {
		'text': "<p>– Cases 5, 6 and 7: The Mar Ukva Trilogy –</p>\n<p>You make your way to the town square and see a cluster of men walking in the same direction. Your curiosity gets the better of you, and you tap one of the men on the shoulder. </p>\n<p>You: Excuse me? Sir? Where are you all going?</p>\n<p>Man: Hello, traveler. I wish I could say we were all gathered for a joyous occasion. Alas, it is not to be. </p>\n<p>You: What’s wrong? </p>\n<p>Man: One of the town’s most righteous scholars is on his deathbed. We are all going to his home to pray and comfort his family. </p>\n<p>You: What makes him the most righteous? </p>\n<p>Man: Well, he embodies our town’s cardinal rule: “You shall surely open your hand to him, and shall surely lend him sufficient for his deficiency in that which is deficient for him” (Deuteronomy 15:8).</p>\n<p>You: Hm, yes, I’ve heard of that. But, “sufficient for his deficiency” is slightly problematic, right? In that, it’s taken to mean what the poor man may have been accustomed to, before he lost his wealth.</p>\n<p>Man: Yes, which this scholar follows to the letter. But, he also goes beyond that. He takes great care to never embarrass the person he’s giving to. </p>\n<p>You: What’s this man’s name?</p>\n<p>Man: Why, it’s Mar Ukva of course! </p>\n<p>You: Mar Ukva? I haven’t heard that name in years.</p>\n<p>Man: Are you acquainted with him? </p>\n<p>You: We met some time ago…</p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Begin\" role=\"link\" tabindex=\"0\">Begin</a> Flashback</p>",
		'passages': {
			'Begin': {
				'text': "<p>In a town not unlike this one, before you embarked on your travels, you lived in a small house, with very few possessions. You were what one would call a pauper, although you hated that term. You tried your best to live scrupulously, but from time to time, it became difficult to scrape together enough to even buy a crust of bread. Until, one night, while you were at home, you were startled by the sound of coins clattering on the floor. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Walk\" role=\"link\" tabindex=\"0\">Walk</a> over to the coins</p>",
			},
			'Walk': {
				'text': "<p>There, slipped through the slot beside your door hinge, were four shiny dinars. You could have cried from joy. Then, the next night, again. And again. Almost every night for the whole week, four dinars were dropped through the slot in your door. This continued on for weeks, although occasionally, some bread or cheese or even meat would find its way into your home. The food was even more of a blessing.</p>\n<p>Go <a class=\"squiffy-link link-passage\" data-passage=\"on\" role=\"link\" tabindex=\"0\">on</a></p>",
			},
			'on': {
				'text': "<p>Although you admired the donors’ commitment to anonymous giving, one night, you surmised that you simply must find out the identity of your savior. Around the hour that the coins usually find their way into your home, you keep an ear to your door. You hear two sets of footsteps, and jump to open the door. However, by the time the door opens, the two people have already run off, although you know they couldn’t have gotten very far. You look around and hear some movement coming from…a nearby furnace? </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Investigate\" role=\"link\" tabindex=\"0\">Investigate</a></p>",
			},
			'Investigate': {
				'text': "<p>You creep closer to the furnace and overhear a conversation between a man and a woman. </p>\n<p>Man: Do you think he saw us? </p>\n<p>Woman: No, I don’t think so. </p>\n<p>You can’t believe your ears. The pair ran into a furnace just to avoid being seen by you? So that you would not be embarrassed? You are touched. But not touched enough to stop eavesdropping. </p>\n<p>Man: It’s still quite hot in here, isn’t it?</p>\n<p>Woman: Oh my goodness, Ukva! Put your legs on mine! Then, they won’t be burned. </p>\n<p>Mar Ukva: What? My wife, how is this possible? The fire in the furnace is still burning. Why are you unharmed while I am burned? It must be because you are more worthy than I.</p>\n<p>You think this may be a bit of a stretch, but continue listening to hear what the wife has to say.</p>\n<p>Wife: It may very well be. While we both give charity, mine is ready and immediate, because I distribute actual food items. Since you distribute money, which is not as immediately helpful, my charity is “worthier” than yours.</p>\n<p>MU: Huh. It&#39;s kind of crazy that even though your charity is worthier than mine, to the extent that my legs burn and yours do not, you’re still only known as my wife. </p>\n<p>Wife: What can you do? It’s the patriarchy. </p>\n<p>The patriarchy indeed. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"End\" role=\"link\" tabindex=\"0\">End</a> Flashback</p>",
			},
			'End': {
				'text': "<p>Man: Hello? Traveler? You were staring off into space for a moment there. </p>\n<p>You: Oh, apologies. </p>\n<p>Man: Would you like to accompany us to Mar Ukva’s? If you know him? </p>\n<p>You: I suppose I will. </p>\n<p>Continue to <a class=\"squiffy-link link-passage\" data-passage=\"Mar Ukva’s home\" role=\"link\" tabindex=\"0\">Mar Ukva’s home</a>. </p>",
			},
			'Mar Ukva’s home': {
				'text': "<p>You arrive at Mar Ukva’s home and quickly surmise that he is on his deathbed. The atmosphere is somber, and everyone gathers to hear Mar Ukva’s final words before he passes. The man is frail, his beard wispy, and his eyes watery. Yet, he still sits with his back straight, like he is not afraid to die. And you realize, he probably isn’t. </p>\n<p>MU: Unfortunately, I still have one more story in me before I pass. Would you like to <a class=\"squiffy-link link-passage\" data-passage=\"hear\" role=\"link\" tabindex=\"0\">hear</a> it? </p>",
			},
			'hear': {
				'text': "<p>MU: Very well, let us begin. </p>\n<p>Charity is of the utmost importance to both me and to this beautiful town. We all know the maxim. It does not bear repeating. But here is one of my favorite stories to tell. About myself. Because I’m on my deathbed, so indulge me. </p>\n<p>There was once a pauper in the neighborhood I lived in, and every Yom Kippur eve, I sent him four hundred dinars. One year, when I had taken ill, I asked my son, god bless him, to take the money instead of me. He returned a few hours later and said to me, “that pauper does NOT need charity!” So I asked him what he saw. My son replies, “I saw him spilling old wine on the ground, just to give the room a nice smell? This is what your money is going toward, Father!” He was so outraged on my behalf, it was cute. But I said back “If he is pampered this much and requires even this luxury, then he needs even more money.” And I doubled the funds and sent them. </p>\n<p>Man: To Mar Ukva, and his endless dedication to charity! Hear, hear! </p>\n<p>Group: Hear, hear! </p>\n<p>Mar Ukva grins somewhat self-consciously from his bed. Then, he begins to cough. It racks his whole body and a hush falls over the room. People remember why they are here. </p>\n<p>MU: I don’t have much time. Please, can someone bring me my <a class=\"squiffy-link link-passage\" data-passage=\"charity records\" role=\"link\" tabindex=\"0\">charity records</a>? </p>",
			},
			'charity records': {
				'text': "<p>A servant shuffles in the room with a stack of papers. The men part for him, and a path clears to Mar Ukva’s bed. Mar Ukva gingerly shuffles through the papers, and his face becomes distraught. </p>\n<p>Servant: What is the matter? You have given seven thousand gold dinars to charity! </p>\n<p>MU: My provisions are light, and the way is far. </p>\n<p>To the shock of the group, Mar Ukva swings his feet out of the bed, and pads over to his documents, and proceeds to slowly scribble out a donation of…</p>\n<p>Servant: Half your remaining funds?? Sir, that is ridiculous! You’re not even allowed to give more than a fifth. </p>\n<p>MU: Thank you for your concern. However, that restriction only applies in one’s lifetime. Not at their death. </p>\n<p>With that, Mar Ukva settles back into his bed, and closes his eyes. The men know that it is time to let Mar Ukva pass in peace, with his family. They file out, silent tears streaming down their cheeks as they go. </p>\n<p>The man from before approaches you. </p>\n<p>Man: Traveler! A group of us are going to venture into one of the poorer neighborhoods and give some charity, in honor of Mar Ukva. Would you like to join us? </p>\n<p>Choice A: <a class=\"squiffy-link link-section\" data-section=\"Join the group\" role=\"link\" tabindex=\"0\">Join the group</a></p>\n<p>Choice B: <a class=\"squiffy-link link-section\" data-section=\"Explore on your own\" role=\"link\" tabindex=\"0\">Explore on your own</a></p>",
			},
		},
	},
	'Join the group': {
		'text': "<p>– Case 8: Rabbi Abba’s Method –</p>\n<p>You follow the men into a neighborhood with cracked roads and unkempt yards. Most of the windows are dark, although you can hear movement coming from within. </p>\n<p>The men, in a fashion similar to Mar Ukva, quietly leave food, clothes, and money on the stoops of doors or on window sills. It is a very nice thing to see. Then, you hear a soft tinkling from farther up the street. </p>\n<p>You squint, and notice a figure walking up and down the streets, holding a scarf. </p>\n<p>Get a <a class=\"squiffy-link link-passage\" data-passage=\"closer look\" role=\"link\" tabindex=\"0\">closer look</a></p>",
		'passages': {
			'closer look': {
				'text': "<p>Upon closer inspection, you realize that the man is grabbing coins from the scarf and subtly tossing them over his shoulder. He continues to look straight on, but tosses and tosses. As he gets further away from his trail of coins, people—needy people—begin to creep out of the shadows and gather them up. </p>\n<p>Choice A: <a class=\"squiffy-link link-section\" data-section=\"Gather some coins for yourself\" role=\"link\" tabindex=\"0\">Gather some coins for yourself</a></p>\n<p>Choice B: <a class=\"squiffy-link link-section\" data-section=\"Approach the man\" role=\"link\" tabindex=\"0\">Approach the man</a></p>",
			},
		},
	},
	'Gather some coins for yourself': {
		'text': "<p>Against your better judgment, you saunter over to the coins on the ground. You crouch to pick some up, only to feel the presence of someone looming over you. You look up, and there’s the man, staring daggers at the hand reaching for the coins. He shakes his head. You’ve been caught. </p>\n<p>Swindlers always lose. Try Again</p>",
		'passages': {
		},
	},
	'Approach the man': {
		'text': "<p>You: Excuse me, sir, but it appears that you’re dropping your coins.</p>\n<p>??: It does appear that way, doesn’t it? </p>\n<p>You: Yes. It does.</p>\n<p>??: Well, it appears that way because that is, in fact, what I am doing.</p>\n<p>You: Why are you doing that, sir? </p>\n<p>RA: Oh, don’t call me sir, it’s much too formal. I’m Rabbi Abba. And, you ask why I am dropping my coins? It is because I am giving charity to the community that resides here. </p>\n<p>You: But, everybody else is leaving things at people&#39;s homes. Why do you drop them behind your back?</p>\n<p>RA: You ask a lot of questions, traveler.</p>\n<p>You: Well, how else am I meant to get answers? </p>\n<p>Rabbi Abba grins, and you know you’ve said the right thing. </p>\n<p>RA: Very well, traveler. I toss the coins behind me so as to not embarrass those who need it. </p>\n<p>You: And swindlers? </p>\n<p>RA: I may not be as spry as you, but I’m not dumb. Like this man, for example, skulking in the shadows, waiting for me to leave. </p>\n<p>Rabbi Abba continues to look forward, but nods his head ever so slightly to the left, where in an alleyway, a figure leans against the wall. </p>\n<p>RA: I will make sure to double-back and pass his “hiding place,” and he will leave, too afraid to be caught. </p>\n<p>You: I’m sorry I doubted you. </p>\n<p>RA: Apology accepted. If you don’t mind <a class=\"squiffy-link link-passage\" data-passage=\"waiting\" role=\"link\" tabindex=\"0\">waiting</a> for me to be done here, there’s someone else I would like you to meet. </p>",
		'passages': {
			'waiting': {
				'text': "<p>The two of you walk side-by-side, out of the neighborhood and into a clearer wealthier area of town. Rabbi Abba stops before a certain door and lifts the brass knocker. </p>\n<p>RA: This is Rabbi Hanina’s home. He also knows much about charity, and will be able to answer any questions you may have. </p>\n<p>On cue, the door opens, and a jovial looking man appears before you. </p>\n<p>Rabbi Hanina: Hello Rabbi Abba and…guest? </p>\n<p>RA: This is a traveler, and he is on a journey to understand how our town goes about charity. </p>\n<p>Rabbi Hanina’s face lights up at this. </p>\n<p>RH: Well, my friend! You have certainly come to the right place. Rabbi Elazar is over for tea, but the more the merrier. Come in, come in! There’s more than enough for everyone. </p>\n<p>RA: I’m afraid I have to return home, but please traveler, enjoy Rabbi Hanina and his hospitality. </p>\n<p>You: Thank you for everything Rabbi Abba. </p>\n<p>RA: But of course. It was my pleasure. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Enter Rabbi Hanina’s home\" role=\"link\" tabindex=\"0\">Enter Rabbi Hanina’s home</a></p>",
			},
			'Enter Rabbi Hanina’s home': {
				'text': "<p>– Case 8: Rabbi Hanina’s Gifts –</p>\n<p>You step into a warmly-lit sitting room with three tea cups, saucers, and a tea pot set on a table. A man sits in a chair, looking at ease. Rabbi Hanina shuffles over to an adjacent room, presumably to bring another tea cup. The atmosphere makes you feel molten and an involuntary grin spreads across your face. The man stands to greet you when he realizes another guest has arrived. </p>\n<p>Rabbi Elazar: Hello, I’m Rabbi Elazar. I’m so glad you’ll be joining us for tea, and hopefully the Sabbath meal too, traveler. </p>\n<p>You: It’s nice to meet you. </p>\n<p>Rabbi Hanina pours steaming tea into a cup and hands it to you. The heat travels through the clay and into your fingers. </p>\n<p>You: Thank you, you have a lovely home. </p>\n<p>RH: Oh, that’s all thanks to my wife. She has such an eye for these things. </p>\n<p>You: Where is she now, if I may ask? </p>\n<p>RH: She has just gone to leave some charity with a pauper who lives nearby. I’m accustomed to sending him four dinars every Sabbath eve, but my wife went in my stead, bless her. She should be back any minute. </p>\n<p>And any minute it was, for just a few moments later the front door swung open and a woman walked in. While you could tell her face was usually kind, it was currently fashioned into a belligerent frown. </p>\n<p>Hanina Wife: Hanina! Hanina! You will never believe it. </p>\n<p>RH: My love, what is the matter? </p>\n<p>HW: That man does not need charity. </p>\n<p>RH: What did you hear? </p>\n<p>HW: I went to drop off the dinars, as usual when I overheard a conversation from inside the house. Some people asked the man, “with what do you normally dine? White or colored tablecloths? Tablecloths?! We thought he could barely afford food for the week. Clearly, he is not entitled to our charity. </p>\n<p>You realize that this man is a different kind of swindler than Rabbi Abba tried to guard against. </p>\n<p>Rabbi Elazar: If I may step in here. </p>\n<p>HW: What? What could you possibly say to justify this kind of behavior?</p>\n<p>Rabbi Elazar: Well, to an extent we must appreciate the swindlers who ask for charity that they do not need. </p>\n<p>RH: Fascinating! Say more. </p>\n<p>RE: Were it not for them, who command our attention and receive our charity, we would be sinning every day.</p>\n<p>HW: Sinning? </p>\n<p>RE: Yes, sinning. In failing to properly support the truly poor. Remember the verse: “Beware that there be not a base thought in your heart, saying: The seventh year, the year of release, is at hand; and your eye be evil against your needy brother, and you will not give him; and he cry to the Lord against you, and it be sin in you” (Deuteronomy 15:9). </p>\n<p>Rabbi Hanina and his wife begin nodding along, although you still don’t understand what Rabbi Elazar is getting at. </p>\n<p>HW: Because the swindlers take our money in the name of charity, we have an excuse of sorts for failing to fully meet the needs of the truly poor.</p>\n<p>RE: Exactly. </p>\n<p>You: But, at the end of the day, the swindlers are still stealing from you. </p>\n<p>RH: This is just the way of the world. We can either assume everyone is stealing, and never give charity, or give, and hope that whoever receives is needy. The commandment says to give, and so we give. </p>\n<p>You suppose this is true. It would be impossible to guard against all swindlers. All one has to do is their best, and it is clear that everyone in the town tries to do that, to the extent that they can. </p>\n<p>...</p>\n<p>Thank you for playing! Restart to unlock other paths.</p>",
			},
		},
	},
	'Explore on your own': {
		'text': "<p>– Case 8: Rabbi Abba’s Method –</p>\n<p>You: I think I’ll be all right on my own. Thank you for your help! </p>\n<p>You peel off from the group and wind your way through the different streets. This is one of your favorite things to do as a traveler: wander. In towns like these, it is especially fun to see the different neighborhoods, and the different people within them. After some time, you find yourself walking through one of the poorer neighborhoods. You do want to stay here for long, but <a class=\"squiffy-link link-passage\" data-passage=\"a look around\" role=\"link\" tabindex=\"0\">a look around</a> wouldn’t hurt. </p>",
		'passages': {
			'a look around': {
				'text': "<p>You take in your surroundings, and notice the street is dimly lit. All you can see are your feet, stepping one in front of the other. Until, your eyes catch on something shiny, and you realize it is a coin, on the ground. You look up, confused. A few paces in front of you is a man walking. Every few steps, he tosses a handful of coins behind him. Upon closer inspection you see that he is slipping the coins out of a scarf in his hand. </p>\n<p>He looks like an intriguing fellow. And a considerate one too, as you realize this strange method is just a means of giving charity in a way that won’t embarrass the poor. </p>\n<p>Should you <a class=\"squiffy-link link-passage\" data-passage=\"approach the man\" role=\"link\" tabindex=\"0\">approach the man</a>?</p>",
			},
			'approach the man': {
				'text': "<p>You go to approach him, and find that you are too intimidated. Perhaps if you had been with the group you would have been more courageous…</p>\n<p>Continue <a class=\"squiffy-link link-passage\" data-passage=\"onward\" role=\"link\" tabindex=\"0\">onward</a></p>",
			},
			'onward': {
				'text': "<p>The poorer neighborhood gives way to a wealthier one, and the streets begin to fill up with more people. Homes are beginning to prepare for the Sabbath. Before you can look around further, you feel an abrupt shove into your shoulder. </p>\n<p>– Case 9: Rabbi Hanina’s Gifts –</p>\n<p>??: Oh! I’m so sorry! I was too wrapped up in my thoughts to look where I was going. </p>\n<p>The woman is short, but has a powerful demeanor. Her brows are furrowed and her nose is scrunched. You can’t tell if her face is ruddy from the quick pace of her walking or her anger. </p>\n<p>You: It’s alright. But, can I ask, where are you going in such a rush? And what’s upsetting you? </p>\n<p>??: You’re a curious traveler, aren’t you? Well, I suppose curiosity killed nobody but the cat. I’m Rabbi Hanina’s wife.</p>\n<p>She sticks out a hand, and you shake it, her grip firm. </p>\n<p>Hanina Wife: I’m in a rush because I simply must find my husband. He must hear what I just overheard. Come with me, if you’d like. My husband simply loves having guests, and you will be able to enjoy my tale with a nice cup of tea. </p>\n<p>You: That sounds lovely. If you don’t mind, I would love to join you. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Accompany Rabbi Hanina’s wife\" role=\"link\" tabindex=\"0\">Accompany Rabbi Hanina’s wife</a> to her home</p>",
			},
			'Accompany Rabbi Hanina’s wife': {
				'text': "<p>Rabbi Hanina’s wife entered the home brusquely, not even pausing to wipe her feet on the small rug in front of the threshold. </p>\n<p>Rabbi Hanina: My love? Is that you? </p>\n<p>HW: Yes, it is me, and I’ve brought a guest. </p>\n<p>RH: Oh wonderful! Hello, traveler. </p>\n<p>Rabbi Hanina is portly, with kind eyes and a soft demeanor. You step into a warmly-lit sitting room with three tea cups, saucers, and a tea pot set on a table. Another man sits in a chair, looking at ease. Rabbi Hanina shuffles over to an adjacent room, presumably to bring another tea cup. The atmosphere makes you feel molten and an involuntary grin spreads across your face. The man stands to greet you when he realizes another guest has arrived. </p>\n<p>Rabbi Elazar: Hello, I’m Rabbi Elazar. I’m so glad you’ll be joining us for tea, and hopefully the Sabbath meal too, traveler. </p>\n<p>You: It’s nice to meet you. </p>\n<p>Rabbi Hanina pours steaming tea into a cup and hands it to you. The heat travels through the clay and into your fingers. </p>\n<p>You: Thank you, you have a lovely home. </p>\n<p>HW: Enough small talk! Hanina, you will never believe it. </p>\n<p>RH: My love, what is the matter? </p>\n<p>HW: That man does not need charity. </p>\n<p>RH: What did you hear? </p>\n<p>HW: I went to drop off the dinars, as usual when I overheard a conversation from inside the house. Some people asked the man, “with what do you normally dine? White or colored tablecloths?” Tablecloths?! We thought he could barely afford food for the week. Clearly, he is not entitled to our charity. </p>\n<p>Rabbi Elazar: If I may step in here. </p>\n<p>HW: What? What could you possibly say to justify this kind of behavior?</p>\n<p>Rabbi Elazar: Well, to an extent we must appreciate the swindlers who ask for charity that they do not need. </p>\n<p>RH: Fascinating! Say more. </p>\n<p>RE: Were it not for them, who command our attention and receive our charity, we would be sinning every day.</p>\n<p>HW: Sinning? </p>\n<p>RE: Yes, sinning. In failing to properly support the truly poor. Remember the verse: “Beware that there be not a base thought in your heart, saying: The seventh year, the year of release, is at hand; and your eye be evil against your needy brother, and you will not give him; and he cry to the Lord against you, and it be sin in you” (Deuteronomy 15:9). </p>\n<p>Rabbi Hanina and his wife begin nodding along, although you still don’t understand what Rabbi Elazar is getting at. </p>\n<p>HW: Because the swindlers take our money in the name of charity, we have an excuse of sorts for failing to fully meet the needs of the truly poor.</p>\n<p>RE: Exactly. </p>\n<p>You: But, at the end of the day, the swindlers are still stealing from you. </p>\n<p>RH: This is just the way of the world. We can either assume everyone is stealing, and never give charity, or give, and hope that whoever receives is needy. The commandment says to give, and so we give. </p>\n<p>You suppose this is true. It would be impossible to guard against all swindlers. All one has to do is their best, and it is clear that everyone in the town tries to do that, to the extent that they can. </p>\n<p>...</p>\n<p>Thank you for playing! Restart to unlock other paths.</p>",
			},
		},
	},
	'End Your Journey Here': {
		'text': "<p>Thank you for playing! Restart to unlock other paths.</p>",
		'passages': {
		},
	},
	'Let Meat Boy continue walking south': {
		'text': "<p>You allow Meat Boy to continue walking in the wrong direction. Why should that be your problem? He’ll find his way eventually. Just then, you hear a loud whinnying and a frantic galloping. You look up to see Kardashian’s horse, hurtling toward you at full speed, Hillel the Elder futilely trailing behind him. Before you even have time to scream, the horse tramples over you, crushing your ribs, and legs and arms. You feel suddenly cold as a puddle of warmth spreads beneath you. Everything goes black. </p>\n<p>You should have helped Meat Boy. Try Again. </p>",
		'passages': {
		},
	},
	'Offer to run in front of the horse yourself.': {
		'text': "<p>Kardashian: You would do that? My word, you truly embody the attitude toward charity in our town. Thank you, kind sir. </p>\n<p>You begin to warm up, do some stretches, get your blood flowing. And you’re off, trying to keep up with Kardashian’s horse as he gallops through town. It seems kind of ridiculous to you that the dictate means for someone to go this far. </p>\n<p>Kardashian: I know what you’re probably thinking. It seems kind of ridiculous to you that the dictate means for someone to go this far. </p>\n<p>You: <em>huff</em> You could say that <em>huff</em> yes</p>\n<p>Kardashian: Well, my cousin who lives in Galilee, also poor man, our family has very bad luck I suppose, was given a litra of meat every day. </p>\n<p>You: I mean <em>huff</em> if it was a reasonable amount of a litra of meat <em>huff</em> I don’t really see how that’s a big deal. </p>\n<p>Kardashian: It wouldn’t be, except that because Galilee is so small, they had to slaughter a whole new animal each day just to provide for my cousin. </p>\n<p>You: What? <em>huff</em> That seems kind of ridiculous. Is this how far “sufficient for his needs” extends?</p>\n<p>Kardashian: We just take charity very seriously around these parts. There could be consequences if you don’t…</p>\n<p>You: How ominous.</p>\n<p>Kardashian brings his horse to a stop, and you hunch over your legs, trying not to vomit. </p>\n<p>Kardashian: I think there is more for you to learn good sir. This is Rabbi Nehemya’s humble abode. I believe he can help you on your journey. </p>\n<p>You: Very well. It was nice to meet you, Kardashian. </p>\n<p>Kardashian: And you as well! </p>\n<p>You turn to look at Rabbi Nehemya’s home, and decide that &quot;humble&quot; was an understatement. The paint is chipping, the door’s hinges are loose, and the front yard is severely overgrown. This is definitely someone who could use some charity. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Knock\" role=\"link\" tabindex=\"0\">Knock</a> on the door </p>",
		'passages': {
			'Knock': {
				'text': "<p>– Case 2: Rabbi Nehemya and the Lentils –</p>\n<p>RN: Hello? Who’s there? </p>\n<p>Rabbi Nehemya looks fidgety, and is wearing tattered clothing. His feet are bare and he smells unwashed. </p>\n<p>You: Hello there. I’m a wandering traveler—</p>\n<p>RN: No, please, I can’t handle any more charity for today, especially if you’re used to eating fatty meat and aged wine. </p>\n<p>You: What are you talking about? Don’t you need the charity? </p>\n<p>RN: No, I’m not a beggar, I’m a rabbi. I give charity. </p>\n<p>You: But…your house…and your clothes. </p>\n<p>RN: You’re a traveler, so you wouldn’t know, but in this town, we always give to the needy. No matter what.</p>\n<p>You: So I’ve heard. But, what do you even have to give? </p>\n<p>RN: Well, I did have some lentils. But, that didn’t work out too well. </p>\n<p>You: What do you mean? </p>\n<p>The rabbi looks both ways before leaning in conspiratorially. </p>\n<p>RN: Why don’t you just come inside and see for yourself?</p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Step inside\" role=\"link\" tabindex=\"0\">Step inside</a> the rabbi’s home</p>",
			},
			'Step inside': {
				'text': "<p>Stepping across the threshold of the Rabbi’s door, you immediately notice a lump on the floor, standing out in the otherwise sparsely furnished room. Upon closer inspection, you realize it is a body. The body is limp and unmoving.</p>\n<p>You: Is that…?</p>\n<p>RN: The dead body of a certain man who came to me and asked for fatty meat and aged wine? Yes, yes it is. </p>\n<p>You:  How long has that been here? </p>\n<p>RN: An hour, maybe two.</p>\n<p>You: How did this happen? </p>\n<p>RN: I was just about to get to it once you stopped your incessant questioning. </p>\n<p>You: Sorry.</p>\n<p>RN: So, this man, the one dead on the floor, that is, came up to my home and knocked on my door and asked for some charity. I asked him what he normally dined on, and he said fatty meat and aged wine. Now, I don’t know if you’ve gathered this from my home or my clothes or my general smell, but that is the kind of meal I could only dream of having myself, let alone being able to provide for another person. All I had at the moment was lentils. </p>\n<p>At this, Rabbi Nehemya gestures to a small pot filled with lentils</p>\n<p>RN: I asked the man if he would belittle himself and dine with me on the lentils. He agrees, and after one bite, collapses and dies. </p>\n<p>You: Dies?!?</p>\n<p>RN: Yes, dies. </p>\n<p>You: Because he choked? </p>\n<p>RN: No, nothing of the kind. He just wasn’t used to the food.</p>\n<p>You: Rabbi, you killed a man. With lentils. </p>\n<p>RN: Oh shush, I did absolutely nothing of the kind. </p>\n<p>You: So the man isn’t dead? </p>\n<p>RN: No, he is dead. I just wasn’t the one who killed him. It was his fault for pampering himself so much. If he hadn’t indulged so much, he would have been able to digest my lentils. </p>\n<p>You: I suppose that’s true. Perhaps he was poor because he only dined on foods like fatty meat and aged wine. </p>\n<p>RN: Yes, perhaps. But, this should go to show that sometimes, the rules we’ve decided on for charity here may encourage a dangerous self-indulgence. </p>\n<p>You: Well yes, but whether you like it or not, these are the rules. So maybe you should contemplate the dangers of failing to provide charity at the standard set out by the law. </p>\n<p>RN: Hm. This is proving to be a fruitful discussion. Come sit, and we shall dine on lentils. </p>\n<p>Sit and <a class=\"squiffy-link link-passage\" data-passage=\"eat\" role=\"link\" tabindex=\"0\">eat</a>.</p>",
			},
			'eat': {
				'text': "<p>RN: I think it’s also important to consider the toll that the charity law takes on the community. </p>\n<p>You: How so? </p>\n<p>RN: Have you heard the story of the poor man of noble descent who the people of Galilee provided a litra of meat for every day? </p>\n<p>You: Well, you’ve basically just told it. Although, I am confused why that is much of a story. </p>\n<p>RN: It’s a story, oh-impatient-one, because in order to provide the man with the litra of meat, they would slaughter an animal daily. Just for him! </p>\n<p>You: Oh. Wow. Yes, I suppose that is a heavy burden for the village to take on just for the sake of one person. </p>\n<p>RN: Yes, it is. You’d make a good scholar. Once you’ve completed all of your traveling.</p>\n<p>You: Thank you.</p>\n<p>Just then, the two of you hear a knock on the door.</p>\n<p>RN: What is it now? </p>\n<p>Rabbi Nehemya opens the door to reveal a harried-looking woman, a sack in her hand. </p>\n<p>??: Hello there, so sorry to bother you, but I was just wondering if I could ask you for some directions. </p>\n<p>RN: Now that I can provide for you. If it was aged wine, that would be a different story. </p>\n<p>??: Oh, that’s alright, I’ve got my own right here. </p>\n<p>The woman lifts up her sack. </p>\n<p>??: I’d offer you some, but it’s actually a gift, for my brother, Rava. That’s actually where I need directions to. </p>\n<p>RN: Rava is actually an old friend of mine. We study together, from time to time. It’s just north of here, and then a left on Charity Lane. </p>\n<p>Sister: Perfect, thank you so much. </p>\n<p>RN: But, it is getting a bit dark out. You’re better off having an escort. </p>\n<p>He gives you a pointed look. </p>\n<p>RN: Traveler, you had no plans tonight, did you? </p>\n<p>Choice A: <a class=\"squiffy-link link-section\" data-section=\"Say you are busy\" role=\"link\" tabindex=\"0\">Say you are busy</a></p>\n<p>Choice B: <a class=\"squiffy-link link-section\" data-section=\"Escort Rava’s sister\" role=\"link\" tabindex=\"0\">Escort Rava’s sister</a></p>",
			},
		},
	},
	'Escort Rava’s sister': {
		'text': "<p>– Case 3: Rava and His Sister –</p>\n<p>You: Nope, no plans at all. I’ll accompany you. </p>\n<p>Sister: That’s very kind. Thank you, traveler. </p>\n<p>The two of you begin your short journey to Rava’s house. The walk is nice, and as dusk settles in, you begin to make small talk with Rava’s sister. </p>\n<p>You: Do you see your brother often? Do you dine together regularly? </p>\n<p>Sister: No. I haven’t seen him in 13 years, actually. </p>\n<p>You: Jeez. What happened?</p>\n<p>Sister: A story for another day.</p>\n<p>You: Let me help you carry one of those. </p>\n<p>Sister: Oh, thank you dear. That’s all right. We’re just about <a class=\"squiffy-link link-passage\" data-passage=\"there\" role=\"link\" tabindex=\"0\">there</a>.</p>",
		'passages': {
			'there': {
				'text': "<p>The two of you approach a small cottage with a thatched roof and a square window. On the stoop you see two men in a heated conversation, one you assume is Rava. </p>\n<p>Sister: Brother? What’s going on here? </p>\n<p>Rava: Sister? It’s been thirteen years! What are you doing here? </p>\n<p>Sister: I was in the neighborhood and thought I’d say hello. I also come bearing gifts! I hope you haven’t supped yet; it’s fattened hen and aged wine. </p>\n<p>Rava’s face falls. </p>\n<p>Rava: What did you say? </p>\n<p>Man: Ha! I knew it! </p>\n<p>You: What’s going on? </p>\n<p>Rava: Sister, who is this? Your betrothed? </p>\n<p>Sister: God no! Just a traveler who’s entertaining me with some conversation for the way. </p>\n<p>You: Okay, ouch. But yes, I am merely a traveler. A traveler curious about what is going on here. </p>\n<p>Rava: Very well. I suppose you should all come in and enjoy this fattened hen and aged wine my sister has so graciously brought us. You don’t mind, do you sister? </p>\n<p>Sister: Not at all! The more the merrier, and I must admit, I am also intrigued. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Enter\" role=\"link\" tabindex=\"0\">Enter</a> into the house</p>",
			},
			'Enter': {
				'text': "<p>Your eclectic group heads into Rava’s cottage and sits around the table, while his sister doles out the wine and poultry. </p>\n<p>Rava: Now, where to begin. </p>\n<p>Man: With me, probably</p>\n<p>The Man already has his face stuffed with hen. It is kind of gross. </p>\n<p>Rava: So, this guy came to my door asking for charity. Fine, sure, I’m a nice guy. I asked him what he normally eats, the classic question. He then proceeds to tell me that he’s used to fattened hen and aged wine. Like, that’s his regular meal. This pisses me off a little. Rightfully I think.</p>\n<p>Man: Well, clearly wrongfully. </p>\n<p>Rava: I don’t appreciate interruptions. </p>\n<p>Rava snatches the bottle away from the Man before he can poor himself more. </p>\n<p>Rava: Anyway, I asked him whether he wasn’t concerned about placing such a burden on the community by expecting food like that. For charity, no less. </p>\n<p>Man: But I said ‘It’s not their money I’m eating. I receive my sustenance from the Merciful One.’ You guys know what I’m talking about, right? That verse from Psalms — that God gives each person what’s appropriate in its time, and that the community is only the agent carrying that out.</p>\n<p>Sister: A sound point. Apologies brother, I think I’m with the man on this one. </p>\n<p>Man: Ha! </p>\n<p>Rava: I started to argue with him, until you two showed up. With the hen, and the wine. </p>\n<p>Man: Divine providence! To be sure. </p>\n<p>Rava: It was difficult to refute then. It was as if God himself had come down and told me ‘you were wrong’ Himself. There’s no other explanation for the convenience of the timing. </p>\n<p>Man: And here we are. Eating your delicious hen and drinking your delicious wine. </p>\n<p>You: I have a question. \nRava jumps. </p>\n<p>Rava: Gah! I forgot you were here. What do you want, traveler? \nYou: Well, if the community is the “agent of God” for charity, then doesn’t that impose a heavy, and sometimes unreasonable burden on the community? </p>\n<p>Sister: I see what he’s saying. Like that story with the Kardashian and his litra of meat. </p>\n<p>You: Yes exactly. </p>\n<p>Man: Well, who are we to argue with the divine. What God says goes. And clearly, God says “let them eat fattened hen!” </p>\n<p>Sitting at Rava’s table, you are sure there’s more to this story. More investigations to be done. The question remains, traveler: do you continue onward? </p>\n<p><a class=\"squiffy-link link-section\" data-section=\"Continue\" role=\"link\" tabindex=\"0\">Continue</a></p>\n<p><a class=\"squiffy-link link-section\" data-section=\"End Your Journey Here\" role=\"link\" tabindex=\"0\">End Your Journey Here</a></p>",
			},
		},
	},
	'Continue': {
		'text': "<p>– Cases 5, 6 and 7: The Mar Ukva Trilogy –</p>\n<p>You make your way to the town square and see a cluster of men walking in the same direction. Your curiosity gets the better of you, and you tap one of the men on the shoulder. </p>\n<p>You: Excuse me? Sir? Where are you all going?</p>\n<p>Man: Hello, traveler. I wish I could say we were all gathered for a joyous occasion. Alas, it is not to be. </p>\n<p>You: What’s wrong? </p>\n<p>Man: One of the town’s most righteous scholars is on his deathbed. We are all going to his home to pray and comfort his family. </p>\n<p>You: What makes him the most righteous? </p>\n<p>Man: Well, he embodies our town’s cardinal rule: “You shall surely open your hand to him, and shall surely lend him sufficient for his deficiency in that which is deficient for him” (Deuteronomy 15:8).</p>\n<p>You: Hm, yes, I’ve heard of that. But, “sufficient for his deficiency” is slightly problematic, right? In that, it’s taken to mean what the poor man may have been accustomed to, before he lost his wealth.</p>\n<p>Man: Yes, which this scholar follows to the letter. But, he also goes beyond that. He takes great care to never embarrass the person he’s giving to. </p>\n<p>You: What’s this man’s name?</p>\n<p>Man: Why, it’s Mar Ukva of course! </p>\n<p>You: Mar Ukva? I haven’t heard that name in years.</p>\n<p>Man: Are you acquainted with him? </p>\n<p>You: We met some time ago…</p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Begin\" role=\"link\" tabindex=\"0\">Begin</a> Flashback</p>",
		'passages': {
			'Begin': {
				'text': "<p>In a town not unlike this one, before you embarked on your travels, you lived in a small house, with very few possessions. You were what one would call a pauper, although you hated that term. You tried your best to live scrupulously, but from time to time, it became difficult to scrape together enough to even buy a crust of bread. Until, one night, while you were at home, you were startled by the sound of coins clattering on the floor. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Walk\" role=\"link\" tabindex=\"0\">Walk</a> over to the coins</p>",
			},
			'Walk': {
				'text': "<p>There, slipped through the slot beside your door hinge, were four shiny dinars. You could have cried from joy. Then, the next night, again. And again. Almost every night for the whole week, four dinars were dropped through the slot in your door. This continued on for weeks, although occasionally, some bread or cheese or even meat would find its way into your home. The food was even more of a blessing.</p>\n<p>Go <a class=\"squiffy-link link-passage\" data-passage=\"on\" role=\"link\" tabindex=\"0\">on</a></p>",
			},
			'on': {
				'text': "<p>Although you admired the donors’ commitment to anonymous giving, one night, you surmised that you simply must find out the identity of your savior. Around the hour that the coins usually find their way into your home, you keep an ear to your door. You hear two sets of footsteps, and jump to open the door. However, by the time the door opens, the two people have already run off, although you know they couldn’t have gotten very far. You look around and hear some movement coming from…a nearby furnace? </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"Investigate\" role=\"link\" tabindex=\"0\">Investigate</a></p>",
			},
			'Investigate': {
				'text': "<p>You creep closer to the furnace and overhear a conversation between a man and a woman. </p>\n<p>Man: Do you think he saw us? </p>\n<p>Woman: No, I don’t think so. </p>\n<p>You can’t believe your ears. The pair ran into a furnace just to avoid being seen by you? So that you would not be embarrassed? You are touched. But not touched enough to stop eavesdropping. </p>\n<p>Man: It’s still quite hot in here, isn’t it?</p>\n<p>Woman: Oh my goodness, Ukva! Put your legs on mine! Then, they won’t be burned. </p>\n<p>Mar Ukva: What? My wife, how is this possible? The fire in the furnace is still burning. Why are you unharmed while I am burned? It must be because you are more worthy than I.</p>\n<p>You think this may be a bit of a stretch, but continue listening to hear what the wife has to say.</p>\n<p>Wife: It may very well be. While we both give charity, mine is ready and immediate, because I distribute actual food items. Since you distribute money, which is not as immediately helpful, my charity is “worthier” than yours.</p>\n<p>MU: Huh. It&#39;s kind of crazy that even though your charity is worthier than mine, to the extent that my legs burn and yours do not, you’re still only known as my wife. </p>\n<p>Wife: What can you do? It’s the patriarchy. </p>\n<p>The patriarchy indeed. </p>\n<p><a class=\"squiffy-link link-passage\" data-passage=\"End\" role=\"link\" tabindex=\"0\">End</a> Flashback</p>",
			},
			'End': {
				'text': "<p>Man: Hello? Traveler? You were staring off into space for a moment there. </p>\n<p>You: Oh, apologies. </p>\n<p>Man: Would you like to accompany us to Mar Ukva’s? If you know him? </p>\n<p>You: I suppose I will. </p>\n<p>Continue to <a class=\"squiffy-link link-passage\" data-passage=\"Mar Ukva’s home\" role=\"link\" tabindex=\"0\">Mar Ukva’s home</a>. </p>",
			},
			'Mar Ukva’s home': {
				'text': "<p>You arrive at Mar Ukva’s home and quickly surmise that he is on his deathbed. The atmosphere is somber, and everyone gathers to hear Mar Ukva’s final words before he passes. The man is frail, his beard wispy, and his eyes watery. Yet, he still sits with his back straight, like he is not afraid to die. And you realize, he probably isn’t. </p>\n<p>MU: Unfortunately, I still have one more story in me before I pass. Would you like to <a class=\"squiffy-link link-passage\" data-passage=\"hear\" role=\"link\" tabindex=\"0\">hear</a> it? </p>",
			},
			'hear': {
				'text': "<p>MU: Very well, let us begin. </p>\n<p>Charity is of the utmost importance to both me and to this beautiful town. We all know the maxim. It does not bear repeating. But here is one of my favorite stories to tell. About myself. Because I’m on my deathbed, so indulge me. </p>\n<p>There was once a pauper in the neighborhood I lived in, and every Yom Kippur eve, I sent him four hundred dinars. One year, when I had taken ill, I asked my son, god bless him, to take the money instead of me. He returned a few hours later and said to me, “that pauper does NOT need charity!” So I asked him what he saw. My son replies, “I saw him spilling old wine on the ground, just to give the room a nice smell? This is what your money is going toward, Father!” He was so outraged on my behalf, it was cute. But I said back “If he is pampered this much and requires even this luxury, then he needs even more money.” And I doubled the funds and sent them. </p>\n<p>Man: To Mar Ukva, and his endless dedication to charity! Hear, hear! </p>\n<p>Group: Hear, hear! </p>\n<p>Mar Ukva grins somewhat self-consciously from his bed. Then, he begins to cough. It racks his whole body and a hush falls over the room. People remember why they are here. </p>\n<p>MU: I don’t have much time. Please, can someone bring me my <a class=\"squiffy-link link-passage\" data-passage=\"charity records\" role=\"link\" tabindex=\"0\">charity records</a>? </p>",
			},
			'charity records': {
				'text': "<p>A servant shuffles in the room with a stack of papers. The men part for him, and a path clears to Mar Ukva’s bed. Mar Ukva gingerly shuffles through the papers, and his face becomes distraught. </p>\n<p>Servant: What is the matter? You have given seven thousand gold dinars to charity! </p>\n<p>MU: My provisions are light, and the way is far. </p>\n<p>To the shock of the group, Mar Ukva swings his feet out of the bed, and pads over to his documents, and proceeds to slowly scribble out a donation of…</p>\n<p>Servant: Half your remaining funds?? Sir, that is ridiculous! You’re not even allowed to give more than a fifth. </p>\n<p>MU: Thank you for your concern. However, that restriction only applies in one’s lifetime. Not at their death. </p>\n<p>With that, Mar Ukva settles back into his bed, and closes his eyes. The men know that it is time to let Mar Ukva pass in peace, with his family. They file out, silent tears streaming down their cheeks as they go. </p>\n<p>The man from before approaches you. </p>\n<p>Man: Traveler! A group of us are going to venture into one of the poorer neighborhoods and give some charity, in honor of Mar Ukva. Would you like to join us? </p>\n<p>Choice A: <a class=\"squiffy-link link-section\" data-section=\"Join the group\" role=\"link\" tabindex=\"0\">Join the group</a></p>\n<p>Choice B: <a class=\"squiffy-link link-section\" data-section=\"Explore on your own\" role=\"link\" tabindex=\"0\">Explore on your own</a></p>",
			},
		},
	},
	'Say you are busy': {
		'text': "<p>You: I’m sorry, but I did have some merrymaking at the pubs planned for soon after this. </p>\n<p>Sister: Not to worry, I’ll be on my way.</p>\n<p>RN: Don’t feel too bad. A traveler such as yourself deserves some merrymaking from time to time. </p>\n<p>You: My thoughts exactly. </p>\n<p>You scoop up a hefty spoonful of lentils into your mouth, only to feel a seed slip down the wrong pipe. You begin to cough. And cough. And cough. The seed will not budge. Rabbi Nehemya offers you some water, which you proceed to spill all over your front. Soon, you stop coughing. Begin to lose feeling in your hands, your feet. Your vision becomes spotty, your face blue. You fall to the ground, and eventually, stop writhing. Now, Rabbi Nehemya has two dead bodies to deal with. </p>\n<p>Should have escorted the sister. Try again.</p>",
		'passages': {
		},
	},
}
})();