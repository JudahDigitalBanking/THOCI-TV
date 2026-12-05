sub init()
    m.programmes = m.top.findNode("programmes")
    m.player = m.top.findNode("player")
    m.status = m.top.findNode("status")
    m.help = m.top.findNode("help")
    m.programmes.observeField("itemSelected", "onProgrammeSelected")
    m.player.observeField("state", "onPlayerStateChanged")

    loader = CreateObject("roSGNode", "LoadVideosTask")
    m.top.appendChild(loader)
    m.loader = loader
    loader.observeField("videos", "onVideosLoaded")
    loader.observeField("loadError", "onLoadError")
    loader.control = "RUN"
end sub

sub onVideosLoaded()
    videos = m.loader.videos
    if videos <> invalid and videos.getChildCount() > 0
        m.programmes.content = videos
        m.status.text = "Choose a programme and press OK to watch."
        m.programmes.setFocus(true)
    else
        m.status.text = "No compatible MP4 or HLS programmes are available yet."
    end if
end sub

sub onLoadError()
    if m.loader.loadError <> invalid and m.loader.loadError <> ""
        m.status.text = "Programme library unavailable. Check the TV internet connection."
    end if
end sub

sub onProgrammeSelected()
    selected = m.programmes.itemSelected
    if selected = invalid then return
    item = m.programmes.content.getChild(selected)
    if item = invalid then return

    m.player.visible = true
    m.programmes.visible = false
    m.help.text = "Press BACK to return to the programme list."
    m.status.text = "Now playing: " + item.title
    m.player.content = item
    m.player.control = "play"
    m.player.setFocus(true)
end sub

sub onPlayerStateChanged()
    state = m.player.state
    if state = "error"
        m.status.text = "This video could not be played on this Roku device."
    else if state = "finished"
        m.status.text = "Programme ended. Press BACK to choose another."
    end if
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "back"
        if m.player.visible
            m.player.control = "stop"
            m.player.visible = false
            m.programmes.visible = true
            m.programmes.setFocus(true)
            m.status.text = "Choose another THOCI TV programme."
            m.help.text = "Use UP/DOWN and OK to select a programme. Press BACK to return."
            return true
        end if
    end if
    return false
end function
