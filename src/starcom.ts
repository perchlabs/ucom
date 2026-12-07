import compman from './component_manager.ts'
import pluginCore from './PluginCore.ts'
import pluginDOM from './PluginDOM.ts'
import pluginRelative from './PluginRelative.ts'
import pluginImport from './PluginImport.ts'
import pluginStyle from './PluginStyle.ts'
import pluginReactive from './PluginReactive'

const starcom = compman([
  pluginCore,
  pluginDOM,
  pluginRelative,
  pluginImport,
  pluginStyle,
  pluginReactive,
])
starcom.start()
