// Silences test browsers: the audio graph still runs (timing, analysers), but nothing reaches the speakers.
(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    // An OfflineAudioContext renders to a buffer, never the speakers, so it stays audible to the test.
    if (typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode && !(dest.context instanceof OfflineAudioContext)) {
      const c = dest.context;
      if (!c.__mute) { c.__mute = c.createGain(); c.__mute.gain.value = 0; connect.call(c.__mute, dest); }
      return connect.call(this, c.__mute, ...rest);
    }
    return connect.call(this, dest, ...rest);
  };
  if (window.speechSynthesis) { const speak = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = (u) => { u.volume = 0; speak(u); }; }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { this.muted = true; this.volume = 0; return play.call(this); };
})();
